package handlers_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"jejak-backend/internal/adapter/http/handlers"
	"jejak-backend/internal/usecase"
)

// warmAI hanya menghitung RedactText lewat channel (aman dipanggil dari goroutine).
type warmAI struct {
	fakeAI
	calls chan string
}

func (w *warmAI) RedactText(_ context.Context, text string) (usecase.RedactOutput, error) {
	w.calls <- text
	return usecase.RedactOutput{Text: text}, nil
}

func TestAIWarmupOncePerMinute(t *testing.T) {
	ai := &warmAI{calls: make(chan string, 4)}
	h := handlers.HandleAIWarmup(&handlers.Deps{AIEngine: ai})

	for i := 0; i < 3; i++ {
		rec := httptest.NewRecorder()
		h(rec, httptest.NewRequest(http.MethodPost, "/api/v1/ai/warmup", nil))
		if rec.Code != http.StatusAccepted {
			t.Fatalf("panggilan %d: harus 202, dapat %d", i, rec.Code)
		}
	}
	select {
	case <-ai.calls:
	case <-time.After(2 * time.Second):
		t.Fatal("ai-engine tidak dibangunkan")
	}
	select {
	case <-ai.calls:
		t.Fatal("dalam semenit ai-engine hanya boleh dibangunkan sekali")
	case <-time.After(200 * time.Millisecond):
	}
}
