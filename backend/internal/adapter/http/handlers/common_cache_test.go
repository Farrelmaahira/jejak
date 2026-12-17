package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestWriteJSONCachedETag(t *testing.T) {
	v := map[string]string{"nomor": "PRK-2026-048"}
	first := httptest.NewRecorder()
	WriteJSONCached(first, httptest.NewRequest(http.MethodGet, "/", nil), v, time.Minute)
	etag := first.Header().Get("ETag")
	if first.Code != http.StatusOK || etag == "" || first.Header().Get("Cache-Control") != "private, max-age=60" {
		t.Fatalf("respons pertama: code=%d etag=%q cc=%q", first.Code, etag, first.Header().Get("Cache-Control"))
	}

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("If-None-Match", etag)
	again := httptest.NewRecorder()
	WriteJSONCached(again, req, v, time.Minute)
	if again.Code != http.StatusNotModified || again.Body.Len() != 0 {
		t.Fatalf("ETag sama harus 304 tanpa isi, dapat %d (%d byte)", again.Code, again.Body.Len())
	}

	changed := httptest.NewRecorder()
	WriteJSONCached(changed, req, map[string]string{"nomor": "PRK-2026-049"}, time.Minute)
	if changed.Code != http.StatusOK {
		t.Fatalf("data berubah harus 200, dapat %d", changed.Code)
	}
}
