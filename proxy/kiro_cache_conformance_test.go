package proxy

import (
	"encoding/json"
	"strings"
	"testing"
)

// buildTurn builds the upstream /v1/responses body for a conversation with n
// completed turns and a final user message, through the real builder.
func buildTurn(t *testing.T, n int, final string) string {
	t.Helper()
	p := &KiroPayload{}
	p.ConversationState.ChatTriggerType = "MANUAL"
	p.ConversationState.ConversationID = "sess_d8bf9e84-ce0f-4e1f-93a8-9c99c5dcedee"
	p.ConversationState.RootConversationID = p.ConversationState.ConversationID

	system := strings.Repeat("# Kiro - System Prompt\nYou are a careful coding assistant.\n", 40)
	// The priming pair the translator builds: user (system) then assistant ack.
	p.ConversationState.History = append(p.ConversationState.History,
		KiroHistoryMessage{UserInputMessage: &KiroUserInputMessage{Content: system, Origin: "KIRO_CLI", ModelID: "auto"}},
		KiroHistoryMessage{AssistantResponseMessage: &KiroAssistantResponseMessage{Content: "I will follow these instructions."}},
	)
	for i := 0; i < n; i++ {
		p.ConversationState.History = append(p.ConversationState.History,
			KiroHistoryMessage{UserInputMessage: &KiroUserInputMessage{Content: "turn " + string(rune('a'+i)) + " question", Origin: "KIRO_CLI", ModelID: "auto"}},
			KiroHistoryMessage{AssistantResponseMessage: &KiroAssistantResponseMessage{Content: "turn " + string(rune('a'+i)) + " answer"}},
		)
	}
	cur := &p.ConversationState.CurrentMessage.UserInputMessage
	cur.Content = final
	cur.ModelID = "auto"
	cur.Origin = "KIRO_CLI"
	ensureAgentContinuationID(p)

	b, err := json.Marshal(buildResponsesRequest(p))
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// A server-side prompt cache can only hit when the start of the request is
// identical between turns. The capture shows the official client's second
// turn costing ~45% less than its first, so its prefix is stable; the
// gateway's must be too.
func TestResponsesPrefixIsStableAcrossTurns(t *testing.T) {
	turn1 := buildTurn(t, 0, "first question")
	turn2 := buildTurn(t, 1, "second question")

	// Both must open with the same system-prompt item, in the official
	// client's key order (role before content).
	const sysStart = `{"model":"auto","input":[{"role":"user","content":"# Kiro - System Prompt`
	if !strings.HasPrefix(turn1, sysStart) || !strings.HasPrefix(turn2, sysStart) {
		t.Fatalf("SHAPE1=%.160s | SHAPE2=%.160s", turn1, turn2)
	}

	// Everything up to the end of the priming pair must be byte-identical:
	// that is the cached prefix. The assistant ack ends the prefix; find
	// where it ends in each body and compare up to there.
	const ack = `{"role":"assistant","content":"I will follow these instructions."}`
	i1 := strings.Index(turn1, ack)
	i2 := strings.Index(turn2, ack)
	if i1 < 0 || i2 < 0 {
		t.Fatal("priming pair not found")
	}
	end := len(ack)
	if turn1[:i1+end] != turn2[:i2+end] {
		t.Fatalf("cached prefix changed between turns:\n%s\n%s", head(turn1), head(turn2))
	}
	if i1 != i2 {
		t.Fatalf("prefix length differs between turns: %d vs %d", i1, i2)
	}

	// Turn 2's body must contain turn 1 verbatim after the prefix (history
	// is appended, never rewritten), in the official key order.
	const turn1Replay = `{"role":"user","content":"turn a question"},{"role":"assistant","content":"turn a answer"}`
	if !strings.Contains(turn2, turn1Replay) {
		t.Fatalf("earlier turns are not replayed verbatim in role,content order:\n%s", head(turn2))
	}

	// Nothing time-based or random may sit in the prefix: the continuation
	// id is fresh per request, so it must come after the cached content.
	t.Logf("prefix bytes stable: %d", i1+len(ack))
}

func head(s string) string {
	if len(s) > 400 {
		return s[:400] + "…"
	}
	return s
}
