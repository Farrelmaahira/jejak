"""Pemanggil LLM bersama untuk semua use case: rantai model (provider:model) dengan fallback otomatis.

Alur: complete() mencoba model di AI_PROVIDERS berurutan. 429, 503, timeout, atau jawaban yang tidak lolos validasi
berarti langsung ke model berikutnya, dibatasi sisa deadline pemanggil. Semua gagal -> LlmUnavailable.
Menambah provider: tambahkan satu entri di PROVIDERS (endpoint harus kompatibel OpenAI)."""

import asyncio
import json
import logging
import os
import re
import sys
import time
from dataclasses import dataclass, field
from typing import Callable, TypeVar

import httpx
from pydantic import ValidationError

from app.pii import mask_pii

if sys.version_info >= (3, 11):
    _timeout = asyncio.timeout
else:
    try:
        import async_timeout
        _timeout = async_timeout.timeout
    except ImportError:
        _timeout = None

log = logging.getLogger("ai-engine")
T = TypeVar("T")


@dataclass(frozen=True)
class Provider:
    url: str
    key_env: str  # nama env berisi API key; provider tanpa key dilewati
    model_env: str  # env pengganti model untuk entri AI_PROVIDERS tanpa ":model" (format lama di Azure)
    default_model: str
    # Parameter tambahan yang melekat ke provider, bukan ke model. Model yang menolaknya cukup dihitung gagal.
    extra: dict = field(default_factory=dict)


PROVIDERS = {
    "groq": Provider("https://api.groq.com/openai/v1/chat/completions", "GROQ_API_KEY", "GROQ_MODEL", "qwen/qwen3.8-27b"),
    # Thinking Gemini aktif secara default dan memperlambat JSON panjang; "low" menekannya. Belum diverifikasi ke API
    # sungguhan: bila model menolak (400 di log), hapus extra ini untuk kembali ke perilaku sebelumnya.
    "gemini": Provider(
        "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "GEMINI_API_KEY", "GEMINI_MODEL", "gemini-3.8-flash", {"reasoning_effort": "low"},
    ),
}
# Groq dulu: draf ~1500-1800 token selesai 3-5 dtk di Groq, sedangkan Gemini Flash sering timeout dalam deadline gRPC.
# gpt-oss di depan qwen karena kuota qwen di akun Groq sering 429.
DEFAULT_CHAIN = "groq:openai/gpt-oss-120b,groq:qwen/qwen3.8-27b,gemini:gemini-3.8-flash,gemini:gemini-3.5-flash"
TIMEOUT = float(os.getenv("AI_PROVIDER_TIMEOUT", "8"))  # batas per percobaan (detik)
# Dengan deadline, sisa waktu dibagi rata ke model berikutnya, tapi tiap bagian minimal MIN_ATTEMPT detik: draf kontrak
# berupa JSON panjang (gpt-oss butuh 4-5 dtk), jadi bagian yang lebih pendek hanya membuat semua model gagal.
# Model yang gagal cepat (429/503) tidak memakai bagiannya; sisanya jatuh ke model berikutnya.
MIN_ATTEMPT = 8.0
REPLY_RESERVE = 0.3  # disisakan untuk membalas pemanggil sebelum deadline
MIN_TIMEOUT = 1.0  # sisa waktu di bawah ini tidak cukup untuk satu percobaan lagi
BUSY_MESSAGE = "Layanan AI sedang penuh. Coba lagi beberapa menit lagi, atau lanjutkan menyunting pasal secara manual."


class LlmUnavailable(Exception):
    """Semua model di rantai gagal atau jawabannya tidak lolos validasi. Pesannya aman ditampilkan ke pengguna."""


async def call_provider(name: str, model: str, system: str, user: str, timeout: float = TIMEOUT) -> tuple[str, str]:
    """Satu panggilan chat completion. Mengembalikan (isi jawaban, "provider:model")."""
    p = PROVIDERS[name]
    # timeout httpx berlaku per fase (connect/read) sehingga jawaban yang menetes bisa melewati batas;
    # timeout menjadikannya batas total, yang dibutuhkan agar rantai sempat pindah sebelum deadline gRPC.
    async with _timeout(timeout), httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(
            p.url,
            headers={"Authorization": f"Bearer {os.environ[p.key_env]}"},
            json={
                "model": model,
                "temperature": 0,
                "response_format": {"type": "json_object"},
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                **p.extra,
            },
        )
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"], f"{name}:{model}"


def chain() -> list[tuple[str, str]]:
    """Rantai (provider, model) dari AI_PROVIDERS. Entri tanpa ":model" memakai GROQ_MODEL/GEMINI_MODEL;
    provider tak dikenal atau tanpa API key dilewati."""
    out = []
    for entry in os.getenv("AI_PROVIDERS", DEFAULT_CHAIN).split(","):
        name, _, model = entry.strip().partition(":")  # titik dua pertama; nama model boleh berisi "/"
        if name in PROVIDERS and os.getenv(PROVIDERS[name].key_env):
            out.append((name, model or os.getenv(PROVIDERS[name].model_env, PROVIDERS[name].default_model)))
    return out


def ordered(prefer: str = "") -> list[tuple[str, str]]:
    """Rantai dengan model pilihan pengguna ("provider:model") di depan; sisanya tetap jadi cadangan.
    Pilihan yang tidak ada di rantai diabaikan, jadi pengguna tidak bisa memanggil model di luar AI_PROVIDERS."""
    models = chain()
    picked = [m for m in models if f"{m[0]}:{m[1]}" == prefer]
    return picked + [m for m in models if m not in picked]


async def complete(system: str, user: str, parse: Callable[[str], T], deadline: float | None = None,
                   prefer: str = "") -> tuple[T, str]:
    """Jalankan rantai sampai ada jawaban yang lolos parse(). deadline = waktu time.monotonic() saat pemanggil
    berhenti menunggu (None = tanpa batas). prefer = model pilihan pengguna, dicoba lebih dulu.
    Mengembalikan (hasil parse, "provider:model" yang menjawab)."""
    models = ordered(prefer)
    for i, (name, model) in enumerate(models):
        timeout = TIMEOUT
        if deadline is not None:
            budget = deadline - time.monotonic() - REPLY_RESERVE
            if budget < MIN_TIMEOUT:
                break
            # Satu model lambat tidak boleh menghabiskan deadline: bagi rata ke model tersisa yang masih muat.
            shares = max(1, min(len(models) - i, int(budget // MIN_ATTEMPT)))
            timeout = min(TIMEOUT, budget / shares)
        try:
            content, used = await call_provider(name, model, system, user, timeout)
            return parse(content), used
        except (httpx.HTTPError, TimeoutError, asyncio.TimeoutError, KeyError, IndexError, ValueError, ValidationError) as e:
            # Hanya nama model, kode HTTP + alasan singkat dari penyedia, atau jenis galat; isi kontrak tidak pernah dicatat.
            reason = http_reason(e.response) if isinstance(e, httpx.HTTPStatusError) else type(e).__name__
            log.warning("%s:%s gagal: %s", name, model, reason)
    raise LlmUnavailable(BUSY_MESSAGE)


def http_reason(r: httpx.Response) -> str:
    """Kode status + error.type/message dari body, dipotong 200 karakter. Field lain (mis. failed_generation Groq) bisa
    memuat isi kontrak, jadi tidak diambil; potongan yang mirip API key disamarkan."""
    try:
        body = r.json()
        err = (body[0] if isinstance(body, list) else body)["error"]  # Gemini membungkus galat dalam list
        detail = f"{err.get('type') or err.get('status') or ''} {err.get('message') or ''}".strip()
    except (ValueError, LookupError, TypeError, AttributeError):
        return str(r.status_code)
    detail = re.sub(r"\b(gsk_|AIza|sk-)\S*", "***", " ".join(detail.split()))[:200]
    return f"{r.status_code} {detail}".rstrip()


def json_object(content: str) -> dict:
    """Ambil objek JSON dari jawaban model (toleran terhadap pagar ```json)."""
    if not isinstance(content, str):
        raise ValueError("tidak ada JSON")
    start, end = content.find("{"), content.rfind("}")
    if start < 0 or end < start:
        raise ValueError("tidak ada JSON")
    return json.loads(content[start : end + 1])


def fence(text: str, tag: str) -> str:
    """Bungkus DATA dalam <tag>. PII disamarkan dulu karena teks dikirim ke provider eksternal, dan tag yang sama di
    dalam teks dinetralkan agar tidak bisa menutup blok lalu menyisipkan perintah."""
    body = re.sub(rf"</?\s*{tag}\s*>", f"[{tag}]", mask_pii(text), flags=re.IGNORECASE)
    return f"<{tag}>\n{body}\n</{tag}>"
