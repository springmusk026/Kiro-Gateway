package proxy

import (
	"path/filepath"
	"testing"

	"github.com/springmusk026/Kiro-Gateway/config"
)

func TestPoolUsageSkipsBannedAccounts(t *testing.T) {
	if err := config.InitForTest(t, filepath.Join(t.TempDir(), "config.json")); err != nil {
		t.Fatal(err)
	}
	for _, a := range []config.Account{
		{ID: "ok", Enabled: true, BanStatus: "ACTIVE", UsageCurrent: 100, UsageLimit: 1000},
		{ID: "new", Enabled: true, UsageCurrent: 0, UsageLimit: 500},
		{ID: "suspended", Enabled: true, BanStatus: "SUSPENDED", UsageCurrent: 0, UsageLimit: 9000},
		{ID: "off", UsageLimit: 9000},
	} {
		if err := config.AddAccount(a); err != nil {
			t.Fatal(err)
		}
	}
	got := (&Handler{}).computePoolUsage()
	if got.Accounts != 2 || got.Limit != 1500 || got.Remaining != 1400 {
		t.Fatalf("pool usage = %+v, want the two usable accounts (1400 of 1500 left)", got)
	}
}
