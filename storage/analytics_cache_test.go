package storage

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/springmusk026/Kiro-Gateway/telemetry"
)

// Credits from a live capture of two turns of one Kiro CLI conversation:
// the cold turn and the cached turn of the same model.
const (
	dbCapturedColdCredits   = 0.03510019353233831
	dbCapturedCachedCredits = 0.019453460033167492
)

// TestAnalyticsCacheEfficiency checks the per-model cache figures the
// database computes from credits: a model with half its requests cached, one
// with too few requests to judge (left out), and one that always paid the
// same price (no saving).
func TestAnalyticsCacheEfficiency(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	now := time.Now().UTC().Truncate(time.Minute)
	ins := func(id string, ago time.Duration, model, status string, credits float64) {
		_, err := db.Pool.Exec(ctx, `INSERT INTO kiro_request_logs (id, ts, model, account_id, account_email, api_key_id, user_agent, endpoint,
			protocol, status, http_status, error_type, error, credits, stream)
			VALUES ($1, $2, $3, 'a1', 'a1@x.io', 'k1', 'claude-cli/1.0.80 (external, cli)', 'claude', 'responses', $4,
			CASE WHEN $4 = 'success' THEN 200 ELSE 500 END, CASE WHEN $4 = 'success' THEN '' ELSE 'upstream' END,
			CASE WHEN $4 = 'success' THEN '' ELSE 'failed' END, $5, true)`,
			id, now.Add(-ago), model, status, credits)
		if err != nil {
			t.Fatal(err)
		}
	}
	for i := 0; i < 30; i++ {
		ins(fmt.Sprintf("cached-%d", i), time.Duration(i)*time.Minute, "auto", "success", dbCapturedCachedCredits)
		ins(fmt.Sprintf("cold-%d", i), time.Duration(i)*time.Minute, "auto", "success", dbCapturedColdCredits)
	}
	// An error with credits must not count towards the cache figures.
	ins("failed", time.Minute, "auto", "error", dbCapturedColdCredits)
	// Too few requests to judge: left out rather than reported.
	for i := 0; i < 5; i++ {
		ins(fmt.Sprintf("rare-%d", i), time.Duration(i)*time.Minute, "rare-model", "success", dbCapturedCachedCredits)
	}
	// A model that always paid the same price: the cache saved nothing.
	for i := 0; i < 25; i++ {
		ins(fmt.Sprintf("flat-%d", i), time.Duration(i)*time.Minute, "flat-model", "success", dbCapturedColdCredits)
	}

	rep, err := (&Recorder{db: db}).Analytics(ctx, telemetry.AnalyticsQuery{
		From: now.Add(-24 * time.Hour), To: now.Add(time.Minute), Bucket: time.Hour, Location: time.UTC,
	})
	if err != nil {
		t.Fatal(err)
	}
	byModel := map[string]telemetry.AnalyticsCacheRow{}
	for _, c := range rep.CacheEfficiency {
		byModel[c.Model] = c
	}
	if len(rep.CacheEfficiency) != 2 {
		t.Fatalf("cache rows = %+v, want the two models with enough requests", rep.CacheEfficiency)
	}
	if _, ok := byModel["rare-model"]; ok {
		t.Fatal("a model with too few requests must be left out")
	}

	auto := byModel["auto"]
	if auto.Requests != 60 {
		t.Fatalf("auto requests = %d, want 60 (errors excluded)", auto.Requests)
	}
	// The share is the gap between the cold and the cached price, over the
	// cold price.
	wantShare := (dbCapturedColdCredits - dbCapturedCachedCredits) / dbCapturedColdCredits
	if d := auto.SavingsShare - wantShare; d > 1e-9 || d < -1e-9 {
		t.Fatalf("auto savingsShare = %v, want %v", auto.SavingsShare, wantShare)
	}
	// The saving is what the 30 cold requests paid above the cached price.
	wantSaved := 30 * (dbCapturedColdCredits - dbCapturedCachedCredits)
	if d := auto.CachedCredits - wantSaved; d > 1e-9 || d < -1e-9 {
		t.Fatalf("auto cachedCredits = %v, want %v", auto.CachedCredits, wantSaved)
	}
	if d := auto.FullPriceCredits - 60*dbCapturedColdCredits; d > 1e-9 || d < -1e-9 {
		t.Fatalf("auto fullPriceCredits = %v, want %v", auto.FullPriceCredits, 60*dbCapturedColdCredits)
	}
	// Exactly the 30 requests that paid the cached price are cache hits.
	if auto.CachedRequests != 30 {
		t.Fatalf("auto cachedRequests = %v, want 30", auto.CachedRequests)
	}

	flat := byModel["flat-model"]
	if flat.SavingsShare != 0 || flat.CachedCredits != 0 || flat.CachedRequests != 0 {
		t.Fatalf("flat model reported a saving: %+v", flat)
	}

	// The window filter applies: outside it there is nothing to measure.
	old, err := (&Recorder{db: db}).Analytics(ctx, telemetry.AnalyticsQuery{
		From: now.Add(-48 * time.Hour), To: now.Add(-24 * time.Hour), Bucket: time.Hour, Location: time.UTC,
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(old.CacheEfficiency) != 0 {
		t.Fatalf("cache rows in an empty window = %+v", old.CacheEfficiency)
	}
}
