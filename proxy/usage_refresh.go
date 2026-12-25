package proxy

import (
	"hash/fnv"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/springmusk026/Kiro-Gateway/config"
	"github.com/springmusk026/Kiro-Gateway/logger"
)

// Periodic usage refresh for usage-aware routing.
//
// Routing ranks accounts by the usage Kiro reports (getUsageLimits). The
// official client asks for it once when a session starts and then relies on
// the credits each response reports. The gateway keeps a local estimate of
// those credits (pool.usageLocal), so the upstream figure only has to correct
// drift now and then.
//
// How often that happens matters on its own: a call every 10 minutes per
// account is ~140 usage calls a day per account, around the clock and whether
// or not anyone is using the gateway, where a real client makes one per
// session. So an account is refreshed when it is first used after a quiet
// period (usageIdleRefreshAge), and while it is in use at most every
// usageRefreshMinAge (plus a per-account jitter of up to usageRefreshJitter).
// A quota error on the request path only flags the account; the loop refreshes
// it on its next tick (at most once per usageForcedMinGap).
//
// KIRO_USAGE_REFRESH_MINUTES overrides usageRefreshMinAge.

const (
	usageRefreshTick = time.Minute
	// usageRefreshMinAge is how long an in-use account's usage figure is
	// trusted before it is refreshed again.
	usageRefreshMinAge = 4 * time.Hour
	usageRefreshJitter = 1 * time.Hour
	// usageIdleRefreshAge is how stale the figure may be when the account
	// has not been used for a while: the first request after that refreshes
	// it, like a session start would.
	usageIdleRefreshAge   = 12 * time.Hour
	usageForcedMinGap    = 2 * time.Minute
	usageRefreshSpacing  = 500 * time.Millisecond
)

// usageRefreshMinAgeEffective returns the in-use refresh interval, which
// KIRO_USAGE_REFRESH_MINUTES may raise or lower (5 minutes at the least).
func usageRefreshMinAgeEffective() time.Duration {
	if raw := strings.TrimSpace(os.Getenv("KIRO_USAGE_REFRESH_MINUTES")); raw != "" {
		if minutes, err := strconv.Atoi(raw); err == nil && minutes >= 5 {
			return time.Duration(minutes) * time.Minute
		}
	}
	return usageRefreshMinAge
}

// usageRefreshDue reports whether an account's usage data is stale. An
// account that was used since its last refresh is refreshed on the in-use
// interval; one that has been idle is refreshed only when it is next picked
// up, which is what a session start looks like.
func usageRefreshDue(acc *config.Account, now time.Time) bool {
	if acc.LastRefresh <= 0 {
		return true
	}
	age := now.Sub(time.Unix(acc.LastRefresh, 0))
	if acc.LastUsed <= acc.LastRefresh {
		// Not used since the last refresh: wait for the idle interval.
		return age >= usageIdleRefreshAge
	}
	return age >= usageRefreshMinAgeEffective()+usageJitter(acc.ID, acc.LastRefresh)
}

// usageJitter spreads refreshes of different accounts (and of successive
// periods of one account) across the jitter window, deterministically so the
// due check is stable between ticks.
func usageJitter(id string, lastRefresh int64) time.Duration {
	h := fnv.New32a()
	h.Write([]byte(id))
	h.Write([]byte(strconv.FormatInt(lastRefresh, 10)))
	return time.Duration(h.Sum32()%uint32(usageRefreshJitter/time.Second)) * time.Second
}

// requestUsageRefresh asks the loop to refresh an account soon (after a
// quota error). Repeated requests within usageForcedMinGap are ignored.
func (h *Handler) requestUsageRefresh(accountID string) {
	if accountID == "" {
		return
	}
	now := time.Now()
	if v, ok := h.cost.usageForced.Load(accountID); ok {
		if last, _ := v.(time.Time); now.Sub(last) < usageForcedMinGap {
			return
		}
	}
	h.cost.usageForced.Store(accountID, now)
	h.cost.usageForcedPending.Store(accountID, true)
}

func (h *Handler) usageRefreshLoop() {
	ticker := time.NewTicker(usageRefreshTick)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			h.refreshDueUsage(time.Now())
		case <-h.stopRefresh:
			return
		}
	}
}

// refreshDueUsage refreshes the usage of every enabled account whose data is
// stale or that a quota error flagged.
func (h *Handler) refreshDueUsage(now time.Time) int {
	refreshed := 0
	accounts := config.GetAccounts()
	for i := range accounts {
		acc := &accounts[i]
		if !acc.Enabled || accountBearerToken(acc) == "" {
			continue
		}
		_, forced := h.cost.usageForcedPending.LoadAndDelete(acc.ID)
		if !forced && !usageRefreshDue(acc, now) {
			continue
		}
		if refreshed > 0 {
			select {
			case <-h.stopRefresh:
				return refreshed
			case <-time.After(usageRefreshSpacing):
			}
		}
		if err := h.ensureValidToken(acc); err != nil {
			logger.Debugf("[UsageRefresh] token not usable for %s: %v", acc.Email, err)
			continue
		}
		info, err := refreshAccountInfoFn(acc)
		if err != nil {
			logger.Debugf("[UsageRefresh] %s: %v", acc.Email, err)
			continue
		}
		config.UpdateAccountInfo(acc.ID, *info)
		refreshed++
	}
	if refreshed > 0 {
		h.pool.Reload()
	}
	return refreshed
}

// refreshAccountInfoFn is swapped in tests.
var refreshAccountInfoFn = RefreshAccountInfo
