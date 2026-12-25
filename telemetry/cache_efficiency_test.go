package telemetry

import (
	"math"
	"testing"
)

// The figures come from a live capture of two turns of one Kiro CLI
// conversation (model "auto", same ~31 KB system prompt), from the credits
// each turn's response reported:
//
//	turn 1 (cold prompt)  0.03510019353233831 credits
//	turn 2 (cached)      0.019453460033167492 credits
//
// The cached turn cost ~45% less while carrying a slightly larger prompt.
const (
	capturedColdCredits   = 0.03510019353233831
	capturedCachedCredits = 0.019453460033167492
)

func nearly(a, b, tol float64) bool {
	return math.Abs(a-b) <= tol*math.Max(math.Abs(a), math.Abs(b))
}

// rowFor builds what the database hands to Finish for a list of credited
// requests: the tenths of the distribution, what each request paid below the
// cold price, and how many paid the cached price. The database floors the
// saving of each request at zero; so does this.
func rowFor(credits []float64) AnalyticsCacheRow {
	sorted := append([]float64(nil), credits...)
	for i := 1; i < len(sorted); i++ {
		for j := i; j > 0 && sorted[j-1] > sorted[j]; j-- {
			sorted[j-1], sorted[j] = sorted[j], sorted[j-1]
		}
	}
	at := func(p float64) float64 { return sorted[int(math.Round(p*float64(len(sorted)-1)))] }
	c := AnalyticsCacheRow{Model: "auto", Requests: int64(len(credits)), CreditsAtP10: at(0.1), CreditsAtP50: at(0.5), CreditsAtP90: at(0.9)}
	var saved float64
	var hits int64
	for _, v := range credits {
		c.Credits += v
		if gap := c.CreditsAtP90 - v; gap > 0 {
			saved += gap
		}
		if v <= c.CreditsAtP10 {
			hits++
		}
	}
	c.SetMeasured(saved, hits)
	return c
}

func repeat(v float64, n int) []float64 {
	out := make([]float64, n)
	for i := range out {
		out[i] = v
	}
	return out
}

// Half the requests cached, half cold.
func TestCacheRowFinishHalfCached(t *testing.T) {
	c := rowFor(append(repeat(capturedCachedCredits, 30), repeat(capturedColdCredits, 30)...))
	c.Finish()

	// The share is the gap between the cold and the cached price over the
	// cold price: what a cache hit removes from a cold request's credits.
	wantShare := (capturedColdCredits - capturedCachedCredits) / capturedColdCredits
	if !nearly(c.SavingsShare, wantShare, 1e-9) {
		t.Fatalf("savingsShare = %v, want %v", c.SavingsShare, wantShare)
	}
	// Only the 30 cold requests had anything to save, each the whole gap.
	if !nearly(c.CachedCredits, 30*(capturedColdCredits-capturedCachedCredits), 1e-9) {
		t.Fatalf("cachedCredits = %v", c.CachedCredits)
	}
	if c.CachedRequests != 30 {
		t.Fatalf("cachedRequests = %v, want the 30 that paid the cached price", c.CachedRequests)
	}
	if !nearly(c.FullPriceCredits, 60*capturedColdCredits, 1e-9) {
		t.Fatalf("fullPriceCredits = %v, want %v", c.FullPriceCredits, 60*capturedColdCredits)
	}
}

// A split distribution is where a median misleads: with half the requests at
// each price, PostgreSQL interpolates a median between them that no request
// paid. The figures must not depend on it.
func TestCacheRowFinishIgnoresInterpolatedMedian(t *testing.T) {
	credits := append(repeat(capturedCachedCredits, 30), repeat(capturedColdCredits, 30)...)
	c := rowFor(credits)
	// What a continuous percentile actually reports for this distribution.
	c.CreditsAtP50 = (capturedColdCredits + capturedCachedCredits) / 2
	c.Finish()

	wantShare := (capturedColdCredits - capturedCachedCredits) / capturedColdCredits
	if !nearly(c.SavingsShare, wantShare, 1e-9) {
		t.Fatalf("savingsShare = %v followed the interpolated median, want %v", c.SavingsShare, wantShare)
	}
	if !nearly(c.CachedCredits, 30*(capturedColdCredits-capturedCachedCredits), 1e-9) {
		t.Fatalf("cachedCredits = %v", c.CachedCredits)
	}
}

// Every request paid the cold price: the cache saved nothing, and no figure
// may invent a saving by extrapolating a hypothetical higher price.
func TestCacheRowFinishAllColdSavesNothing(t *testing.T) {
	c := rowFor(repeat(capturedColdCredits, 40))
	c.Finish()
	if c.SavingsShare != 0 || c.CachedCredits != 0 || c.CachedRequests != 0 {
		t.Fatalf("reported a saving where every request paid the same price: %+v", c)
	}
	if !nearly(c.FullPriceCredits, 40*capturedColdCredits, 1e-9) {
		t.Fatalf("fullPriceCredits = %v", c.FullPriceCredits)
	}
}

// Every figure stays within what is possible: a saving never exceeds the
// spend, and the cache never serves more requests than there were.
func TestCacheRowFinishStaysWithinBounds(t *testing.T) {
	for _, credits := range [][]float64{
		append(repeat(capturedCachedCredits, 39), capturedColdCredits*100),
		append(repeat(capturedCachedCredits, 19), repeat(capturedColdCredits, 21)...),
		repeat(capturedColdCredits, 40),
		append(repeat(capturedCachedCredits, 20), repeat(capturedColdCredits*3, 20)...),
	} {
		c := rowFor(credits)
		c.Finish()
		if c.CachedCredits < 0 || c.CachedCredits > c.Credits*(1+1e-9) {
			t.Fatalf("cachedCredits %v outside [0, spend %v]", c.CachedCredits, c.Credits)
		}
		if c.CachedRequests < 0 || c.CachedRequests > float64(c.Requests) {
			t.Fatalf("cachedRequests %v outside [0, %d]", c.CachedRequests, c.Requests)
		}
		if c.SavingsShare < 0 || c.SavingsShare > 1 {
			t.Fatalf("savingsShare %v outside [0, 1]", c.SavingsShare)
		}
	}
}

// Degenerate rows must not divide by zero or produce a negative or
// non-finite figure.
func TestCacheRowFinishDegenerate(t *testing.T) {
	for _, c := range []AnalyticsCacheRow{
		{},
		{Model: "m", Requests: 10},
		{Model: "m", Requests: 10, Credits: 1, CreditsAtP50: -1, CreditsAtP10: -3},
		{Model: "m", Requests: 10, Credits: 1, CreditsAtP10: 5, CreditsAtP50: 1, CreditsAtP90: 5},
	} {
		c.Finish()
		for _, v := range []float64{c.SavingsShare, c.CachedCredits, c.CachedRequests, c.FullPriceCredits} {
			if math.IsNaN(v) || math.IsInf(v, 0) || v < 0 {
				t.Fatalf("invalid figure %v for %+v", v, c)
			}
		}
	}
}
