package proxy

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/springmusk026/Kiro-Gateway/config"
)

// captureResponsesRequest runs the raw /v1/responses transport against an
// in-process transport and returns the request as the gateway built it.
func captureResponsesRequest(t *testing.T, account *config.Account, payload *KiroPayload) (*http.Request, string) {
	t.Helper()
	if err := config.InitForTest(t, t.TempDir()+"/config.json"); err != nil {
		t.Fatal(err)
	}
	featureConfigPrefetchDisabled = true
	t.Cleanup(func() { featureConfigPrefetchDisabled = true })

	var captured *http.Request
	var body string
	old := kiroHttpStore.Load()
	kiroHttpStore.Store(&http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		b, _ := io.ReadAll(r.Body)
		body = string(b)
		captured = r
		return &http.Response{
			StatusCode: http.StatusOK,
			Header:     http.Header{"Content-Type": {"text/event-stream"}},
			Body: io.NopCloser(strings.NewReader(strings.Join([]string{
				`data: {"type":"response.output_text.delta","delta":"ok"}`,
				``,
				`data: {"type":"response.completed","response":{"status":"completed","usage":{"input_tokens":1,"output_tokens":1}}}`,
				``,
			}, "\n"))),
		}, nil
	})})
	t.Cleanup(func() { kiroHttpStore.Store(old) })

	cb := &KiroStreamCallback{OnText: func(string, bool) {}}
	if err := callKiroResponsesAPIContext(context.Background(), account, payload, cb); err != nil {
		t.Fatalf("responses call: %v", err)
	}
	if captured == nil {
		t.Fatal("no request was sent")
	}
	return captured, body
}

// The raw /v1/responses request must match the official client's on the wire
// (live capture of a Kiro CLI session, Builder ID login).
func TestResponsesRequestMatchesCapturedClient(t *testing.T) {
	account := &config.Account{
		ID:          "builder-1",
		AuthMethod:  "social",
		AccessToken: "at",
		ProfileArn:  "arn:aws:codewhisperer:us-east-1:123456789012:profile/ABC",
	}
	payload := testPayload()
	payload.ConversationState.CurrentMessage.UserInputMessage.Origin = "KIRO_CLI"
	req, _ := captureResponsesRequest(t, account, payload)

	if req.Method != http.MethodPost || req.URL.Path != "/v1/responses" || req.URL.Host != "runtime.us-east-1.kiro.dev" {
		t.Fatalf("request line: %s %s", req.Method, req.URL)
	}

	want := map[string]string{
		"Content-Type":                "application/json",
		"Authorization":               "Bearer at",
		"X-Amzn-Kiro-Origin":          "KIRO_CLI",
		"X-Amzn-Codewhisperer-Optout": "false",
		"X-Amzn-Kiro-Profile":         "arn:aws:codewhisperer:us-east-1:123456789012:profile/ABC",
		"User-Agent":                  "KiroCLI/3.14.0 KAS/0.66.182 os/" + kiroUAPlatform() + " md/appVersion-3.14.0 app/AmazonQ-For-CLI acp-client/kiro-cli",
		"X-Amzn-Kiro-Attempt":         "1;max=3",
		"X-Amzn-Kiro-Fallback":        "0;max=0",
	}
	for k, v := range want {
		if got := req.Header.Get(k); got != v {
			t.Errorf("%s = %q, want %q", k, got, v)
		}
	}
	// The official raw request carries none of these.
	for _, absent := range []string{"TokenType", "Accept", "Accept-Encoding", "X-Amz-User-Agent", "X-Amzn-Kiro-Agent-Mode", "X-Amzn-Kiro-Mode-Identifier", "X-Amzn-Kiro-Conversation-Id"} {
		if got := req.Header.Get(absent); got != "" {
			t.Errorf("%s must not be sent, got %q", absent, got)
		}
	}
}

// An API key presents the same client, with TokenType API_KEY and no profile.
func TestResponsesRequestAPIKeyIdentity(t *testing.T) {
	account := &config.Account{ID: "k", AuthMethod: "api_key", KiroApiKey: "ksk_x", Region: "us-east-1"}
	payload := testPayload()
	req, _ := captureResponsesRequest(t, account, payload)
	if got := req.Header.Get("Authorization"); got != "Bearer ksk_x" {
		t.Errorf("Authorization = %q", got)
	}
	if got := req.Header.Get("TokenType"); got != "API_KEY" {
		t.Errorf("TokenType = %q, want API_KEY", got)
	}
	if got := req.Header.Get("X-Amzn-Kiro-Profile"); got != "" {
		t.Errorf("API keys carry no profile, got %q", got)
	}
	if got := req.Header.Get("X-Amzn-Kiro-Origin"); got != "KIRO_CLI" {
		t.Errorf("X-Amzn-Kiro-Origin = %q", got)
	}
}

// A Builder ID login sends no TokenType header (live capture).
func TestResponsesRequestBuilderIDHasNoTokenType(t *testing.T) {
	account := &config.Account{ID: "b", AuthMethod: "social", AccessToken: "at"}
	req, _ := captureResponsesRequest(t, account, testPayload())
	if got := req.Header.Get("TokenType"); got != "" {
		t.Errorf("TokenType = %q, want none for Builder ID", got)
	}
}

// The official client waits a long time for the first byte; the transport
// must not cut a slow answer off sooner.
func TestKiroTransportWaitsForFirstByte(t *testing.T) {
	tr := buildKiroTransport("")
	if tr.ResponseHeaderTimeout < 5*time.Minute {
		t.Fatalf("ResponseHeaderTimeout = %s, want at least 5m", tr.ResponseHeaderTimeout)
	}
}
