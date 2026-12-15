"""Rantai fallback antar model (AI_PROVIDERS): format entri, urutan, lompat saat gagal, deadline, pesan akhir."""

import asyncio
import json
import logging
import time

import grpc
import httpx
import pytest
from fastapi.testclient import TestClient

from app import llm
from app.main import app
from support import fake, http_error, rpc
from test_grpc import AUDIT, NO_FINDINGS

DEFAULT = [
    ("groq", "openai/gpt-oss-120b"),
    ("groq", "qwen/qwen3.8-27b"),
    ("gemini", "gemini-3.8-flash"),
    ("gemini", "gemini-3.5-flash"),
]


@pytest.fixture
def default_chain(monkeypatch):
    monkeypatch.delenv("AI_PROVIDERS")


def test_default_chain_order(default_chain):
    assert llm.chain() == DEFAULT


def test_chain_entry_formats(monkeypatch):
    # Titik dua pertama memisahkan provider dan model; tanpa model -> GROQ_MODEL/GEMINI_MODEL (format lama di Azure).
    monkeypatch.setenv("AI_PROVIDERS", "groq:openai/gpt-oss-120b, gemini ,tidak-dikenal:x,groq")
    assert llm.chain() == [("groq", "openai/gpt-oss-120b"), ("gemini", "test"), ("groq", "test")]


def test_provider_without_api_key_is_skipped(monkeypatch, default_chain):
    monkeypatch.delenv("GEMINI_API_KEY")
    assert llm.chain() == [("groq", "openai/gpt-oss-120b"), ("groq", "qwen/qwen3.8-27b")]


def test_failures_move_to_next_model_in_order(monkeypatch, default_chain, caplog):
    calls = []
    groq_429 = {"error": {
        "message": "Rate limit reached for model `qwen/qwen3.8-27b` on tokens per day (TPD). Key gsk_rahasia123 ditolak.",
        "type": "tokens", "code": "rate_limit_exceeded",
        "failed_generation": "Pasal 1: pembayaran diatur kemudian",  # bisa memuat isi kontrak; tidak boleh dicatat
    }}
    gemini_503 = [{"error": {"code": 503, "message": "The model is overloaded. " + "x" * 500, "status": "UNAVAILABLE"}}]
    monkeypatch.setattr(llm, "call_provider", fake({
        "groq:openai/gpt-oss-120b": http_error(503),
        "groq:qwen/qwen3.8-27b": http_error(429, groq_429),
        "gemini:gemini-3.8-flash": http_error(503, gemini_503),
        "gemini:gemini-3.5-flash": NO_FINDINGS,
    }, calls))
    with caplog.at_level(logging.WARNING, logger="ai-engine"):
        res = rpc("AuditContract", AUDIT)
    assert calls == [f"{p}:{m}" for p, m in DEFAULT]
    assert res.model == "gemini:gemini-3.5-flash"
    # Log memuat model, kode, dan alasan singkat penyedia; tidak memuat isi kontrak maupun API key.
    assert "groq:openai/gpt-oss-120b gagal: 503\n" in caplog.text + "\n"  # body kosong -> kode saja
    assert "groq:qwen/qwen3.8-27b gagal: 429 tokens Rate limit reached for model" in caplog.text
    assert "gemini:gemini-3.8-flash gagal: 503 UNAVAILABLE The model is overloaded." in caplog.text
    assert "x" * 200 not in caplog.text  # dipotong
    assert "diatur kemudian" not in caplog.text and "gsk_rahasia" not in caplog.text


def test_invalid_output_counts_as_failure(monkeypatch, default_chain):
    calls = []
    unknown_kode = json.dumps({"findings": [{"kode_pasal": "P-99", "tingkat": "SARAN", "pesan": "x"}]})
    monkeypatch.setattr(llm, "call_provider", fake({"groq:openai/gpt-oss-120b": unknown_kode, "groq": NO_FINDINGS}, calls))
    assert rpc("AuditContract", AUDIT).model == "groq:qwen/qwen3.8-27b" and len(calls) == 2


def test_first_success_stops_the_chain(monkeypatch, default_chain):
    calls = []
    monkeypatch.setattr(llm, "call_provider", fake({"gemini": NO_FINDINGS, "groq": NO_FINDINGS}, calls))
    assert rpc("AuditContract", AUDIT).model == "groq:openai/gpt-oss-120b" and len(calls) == 1


def test_all_fail_returns_busy_message_on_grpc_and_rest(monkeypatch, default_chain):
    monkeypatch.setattr(llm, "call_provider", fake({"gemini": http_error(503), "groq": http_error(429)}))
    with pytest.raises(grpc.aio.AioRpcError) as e:
        rpc("AuditContract", AUDIT)
    assert e.value.code() == grpc.StatusCode.UNAVAILABLE and e.value.details() == llm.BUSY_MESSAGE

    r = TestClient(app).post("/v1/audit", json={"contractText": "x", "checklist": ["a"]}, headers={"X-API-Key": "test-key"})
    assert r.status_code == 503 and r.json()["detail"] == llm.BUSY_MESSAGE


def test_no_attempt_after_deadline(monkeypatch, default_chain):
    calls = []
    monkeypatch.setattr(llm, "call_provider", fake({"gemini": NO_FINDINGS}, calls))
    with pytest.raises(llm.LlmUnavailable):
        asyncio.run(llm.complete("s", "u", str, deadline=0))  # deadline sudah lewat
    assert calls == []


def test_slow_models_leave_time_for_a_later_one_within_deadline(monkeypatch, default_chain):
    # Aturan bagi rata dengan batas per percobaan lebih besar dari bagian adil (deadline 13 dtk, batas 6, minimal 4;
    # dikecilkan 10x). Tanpa bagi rata, dua model lambat memakan 2 x 6 dtk dan model ketiga tidak pernah dicoba.
    for k, v in {"TIMEOUT": 0.6, "MIN_ATTEMPT": 0.4, "REPLY_RESERVE": 0.03, "MIN_TIMEOUT": 0.1}.items():
        monkeypatch.setattr(llm, k, v)
    calls = []

    async def call(name, model, system, user, timeout):
        calls.append((f"{name}:{model}", timeout))
        await asyncio.wait_for(asyncio.sleep(0 if len(calls) == 3 else 5), timeout)  # model 1 & 2 menggantung
        return "ok", f"{name}:{model}"

    monkeypatch.setattr(llm, "call_provider", call)
    started = time.monotonic()
    deadline = started + 1.3
    assert asyncio.run(llm.complete("s", "u", str, deadline)) == ("ok", "gemini:gemini-3.8-flash")
    assert time.monotonic() < deadline and len(calls) == 3
    assert all(0.4 <= t < 0.6 for _, t in calls[:2])  # tiap model lambat dapat bagian adil, tidak seluruh batas


def test_default_timeouts_fit_long_draft_in_25s_deadline(monkeypatch, default_chain):
    # Angka default sungguhan, dikecilkan 20x. Deadline backend 25 dtk: model pertama (gpt-oss) dapat batas penuh untuk
    # ~1800 token (butuh 4-5 dtk), 429 qwen tidak memakan jatah, dan model terakhir masih sempat dicoba.
    scale = 0.05
    for k in ("TIMEOUT", "MIN_ATTEMPT", "REPLY_RESERVE", "MIN_TIMEOUT"):
        monkeypatch.setattr(llm, k, getattr(llm, k) * scale)
    calls = []

    async def call(name, model, system, user, timeout):
        key = f"{name}:{model}"
        calls.append((key, timeout))
        if key == "groq:qwen/qwen3.8-27b":
            raise http_error(429)
        await asyncio.wait_for(asyncio.sleep(0 if key == "gemini:gemini-3.5-flash" else 5), timeout)
        return "ok", key

    monkeypatch.setattr(llm, "call_provider", call)
    deadline = time.monotonic() + 25 * scale
    assert asyncio.run(llm.complete("s", "u", str, deadline)) == ("ok", "gemini:gemini-3.5-flash")
    assert time.monotonic() < deadline and [k for k, _ in calls] == [f"{p}:{m}" for p, m in DEFAULT]
    assert calls[0][1] == pytest.approx(llm.TIMEOUT) and llm.TIMEOUT >= 6 * scale  # cukup untuk gpt-oss
    assert calls[2][1] == pytest.approx(llm.TIMEOUT)  # 429 cepat tidak mengurangi jatah model berikutnya


def test_reasoning_effort_is_sent_to_gemini_only(monkeypatch):
    sent = {}

    def handler(request):
        sent[request.url.host] = json.loads(request.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}]})

    real = httpx.AsyncClient
    monkeypatch.setattr(llm.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    asyncio.run(llm.call_provider("gemini", "gemini-3.5-flash", "s", "u"))
    asyncio.run(llm.call_provider("groq", "openai/gpt-oss-120b", "s", "u"))
    assert sent["generativelanguage.googleapis.com"]["reasoning_effort"] == "low"
    assert "reasoning_effort" not in sent["api.groq.com"] and sent["api.groq.com"]["model"] == "openai/gpt-oss-120b"


def test_slow_trickling_response_is_cut_at_total_timeout(monkeypatch):
    monkeypatch.setattr(llm, "TIMEOUT", 0.5)
    # Jawaban yang menetes tidak kena timeout per fase httpx; harus tetap dipotong oleh batas total.
    async def trickle():
        for _ in range(10):
            await asyncio.sleep(0.2)
            yield b" "

    real = httpx.AsyncClient
    monkeypatch.setattr(llm.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(lambda r: httpx.Response(200, content=trickle())), **kw))
    monkeypatch.setenv("AI_PROVIDERS", "groq:x")
    started = time.monotonic()
    with pytest.raises(llm.LlmUnavailable):
        asyncio.run(llm.complete("s", "u", str))  # TIMEOUT dikecilkan di bawah
    assert time.monotonic() - started < 1.5
