package proxy

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestConsoleSPAFallbackAndAssets(t *testing.T) {
	dir := t.TempDir()
	os.MkdirAll(filepath.Join(dir, "web", "assets"), 0o755)
	os.WriteFile(filepath.Join(dir, "web", "_shell.html"), []byte("<html>shell</html>"), 0o644)
	os.WriteFile(filepath.Join(dir, "web", "assets", "app-abc123.js"), []byte("console.log(1)"), 0o644)
	wd, _ := os.Getwd()
	defer os.Chdir(wd)
	os.Chdir(dir)

	h := &Handler{}
	get := func(p string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", p, nil))
		return w
	}
	for _, p := range []string{"/admin", "/admin/", "/admin/accounts", "/admin/settings"} {
		if w := get(p); w.Code != 200 || !strings.Contains(w.Body.String(), "shell") {
			t.Fatalf("%s: want shell, got %d %q", p, w.Code, w.Body.String())
		}
	}
	w := get("/admin/assets/app-abc123.js")
	if w.Code != 200 || !strings.Contains(w.Header().Get("Cache-Control"), "immutable") {
		t.Fatalf("asset: %d cache=%q", w.Code, w.Header().Get("Cache-Control"))
	}
	if w := get("/admin/assets/missing.js"); w.Code != 404 {
		t.Fatalf("missing asset must 404, got %d", w.Code)
	}
	if w := get("/admin/accounts"); w.Header().Get("Cache-Control") != "no-cache" {
		t.Fatal("shell must not be cached")
	}
}

func TestRootSendsBrowsersToThePublicHome(t *testing.T) {
	dir := t.TempDir()
	wd, _ := os.Getwd()
	defer os.Chdir(wd)
	os.Chdir(dir)

	h := &Handler{}
	get := func(p, accept string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("GET", p, nil)
		if accept != "" {
			r.Header.Set("Accept", accept)
		}
		h.ServeHTTP(w, r)
		return w
	}
	const browser = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
	if w := get("/", browser); w.Code != 200 || !strings.Contains(w.Body.String(), `"status":"ok"`) {
		t.Fatalf("without a built console / must stay the health answer, got %d", w.Code)
	}
	os.MkdirAll("web", 0o755)
	os.WriteFile(filepath.Join("web", "_shell.html"), []byte("<html>shell</html>"), 0o644)
	if w := get("/", browser); w.Code != 302 || w.Header().Get("Location") != "/admin/welcome" {
		t.Fatalf("browser: got %d %q", w.Code, w.Header().Get("Location"))
	}
	for _, c := range [][2]string{{"/", ""}, {"/", "*/*"}, {"/", "application/json"}, {"/health", browser}} {
		if w := get(c[0], c[1]); w.Code != 200 || !strings.Contains(w.Body.String(), `"status":"ok"`) {
			t.Fatalf("%s with Accept %q: got %d %q", c[0], c[1], w.Code, w.Body.String())
		}
	}
}
