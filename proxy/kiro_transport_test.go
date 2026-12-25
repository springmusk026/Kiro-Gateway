package proxy

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestKiroTransportMatchesOfficialClientFraming(t *testing.T) {
	tr := buildKiroTransport("")
	// Live capture: every Kiro request from the official client is HTTP/1.1
	// with "Connection: close", and the server closes after each response.
	if !tr.DisableKeepAlives {
		t.Fatal("Kiro connections must not be kept alive: the official client sends Connection: close")
	}
	if tr.ForceAttemptHTTP2 || len(tr.TLSNextProto) != 0 {
		t.Fatalf("HTTP/2 must not be negotiated: force=%v nextProtos=%v", tr.ForceAttemptHTTP2, tr.TLSNextProto)
	}
	if !tr.DisableCompression {
		t.Fatal("the official client sends no Accept-Encoding")
	}
	if tr.TLSClientConfig == nil || tr.TLSClientConfig.ClientSessionCache == nil {
		t.Fatal("TLS sessions must be cached so each new connection resumes instead of a full handshake")
	}
	if tr.DialContext == nil || tr.TLSHandshakeTimeout <= 0 || tr.ResponseHeaderTimeout <= 0 {
		t.Fatal("dial, handshake and response-header waits must be bounded")
	}

	InitKiroHttpClient("")
	t.Cleanup(func() { InitKiroHttpClient("") })
	if kiroHttpStore.Load().Transport != kiroRestHttpStore.Load().Transport {
		t.Fatal("streaming and REST clients should share one transport")
	}
	const proxy = "http://proxy.example:3128"
	a, b := GetClientForProxy(proxy), GetRestClientForProxy(proxy)
	if a.Transport.(*http.Transport) != b.Transport.(*http.Transport) {
		t.Fatal("per-proxy clients should share one transport")
	}
}

// The request the server sees must carry "Connection: close" on the wire.
func TestKiroRequestsSendConnectionClose(t *testing.T) {
	seen := make(chan string, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen <- r.Header.Get("Connection")
	}))
	defer srv.Close()
	tr := buildKiroTransport("")
	tr.Proxy = nil
	resp, err := (&http.Client{Transport: tr}).Post(srv.URL, "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if got := <-seen; got != "close" {
		t.Fatalf("Connection = %q, want close", got)
	}
}
