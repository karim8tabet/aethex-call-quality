# Decisions

## 2026-11-29: Real calls via OBS two-track recordings, not the AethexAI API
- **Why:** API key not approved in time. The website "Try voice chat" agent is the only real agent I can call.
- **Alternatives:** WebRTC page via `POST /conversation/connect` (needs a key); mixed-audio recording (can't tell who is speaking during overlaps).

## 2026-11-29: Measure caller-perceived delay from audio
- **Why:** AethexAI's transcript already reports server-side `stt/llm/tts/total_latency_ms`, but not what the caller hears (network, playout) and not the language of each turn. Audio gives both.
- **Alternatives:** use their transcript fields only (needs a key; no language).

## 2026-11-29: Fixes are saved as proposals, never applied
- **Why:** I can't edit their demo agent. The docs list no barge-in/endpointing settings, so interruption fixes can only be prompt or `llm_model` changes.

## 2026-11-29: Groq free tier for "suggest a fix"
- **Why:** free, fast, server-side, one swappable file.
- **Alternatives:** Claude API (costs money on my key).

## 2026-11-29: Python 3.12 for the analyzer
- **Why:** faster-whisper depends on ctranslate2 and onnxruntime; 3.12 wheels are the safe bet. 3.14 is also installed but riskier.

## 2026-11-29: Organizations from day one (org → users → agents → calls)
- **Why:** every table carries `org_id`, so one RLS rule covers all of them, and roles (owner/admin/viewer) fit on the membership row.
- **Alternatives:** per-user rows (simpler, but doesn't match how a call centre works).

## 2026-11-30: Pin PyAV below 19
- **Why:** faster-whisper 1.2 passes `metadata_errors` to `av.open`, which PyAV 19 removed; decoding crashed on the first real call. 18.1.1 works. `tests/test_audio.py` decodes a real wav so this fails in tests, not on a call.
- **Alternatives:** read the ffmpeg-made wavs with Python's `wave` module (drops av from our path, but faster-whisper still depends on it).

## 2026-11-30: Ignore caller audio before the agent's first word
- **Why:** OBS starts before the call; the first real call had 36 s of setup noise that produced 2 fake "no reply" issues. The AethexAI agent always speaks first, so the call starts at its first word.
- **Alternatives:** trim recordings by hand (easy to forget); not yet done: language per turn, flagging replies in the wrong language (seen once at 0:42 in call 1).

## 2026-11-30: Language is experimental; delay and interruptions are the headline
- **Why:** Whisper "small" is ~90% sure the Femi agent's clear English is Yoruba. Timing comes straight from the audio and is reliable; language labels aren't. Language stays in the data and transcript, marked experimental.
- **Alternatives:** text-based language detection (new dependency, ~1 h), bigger Whisper model (2–3× slower, may still fail).

## 2026-11-30: Hosted Supabase for dev and deploy
- **Why:** Docker Desktop wasn't running; one hosted free project serves local dev and Vercel. RLS tests are pgTAP SQL run with `supabase test db --linked` inside a rolled-back transaction, so test users never persist.
- **Alternatives:** local Supabase via Docker (~3 GB images, still need hosted for deploy).

## 2026-11-30: Browser uploads straight to Storage; the analyzer pulls work
- **Why:** a 2-min wav is ~4 MB and Vercel caps request bodies at 4.5 MB, so files skip our server. The deployed site can't reach my laptop, so the worker polls for `status = 'uploaded'` and claims a call with a conditional update.
- **Alternatives:** upload through an API route (body limit), FastAPI called by the site (unreachable from Vercel).

## 2026-11-30: Composite foreign keys (id, org_id)
- **Why:** RLS checks each row's own org_id, but a plain foreign key would let an admin attach their call to another org's agent version. Including org_id in the key makes cross-org links impossible.

## 2026-11-30: Explicit table grants that mirror the RLS policies
- **What:** second migration grants `select` on all tables to `authenticated`, writes only on agents/versions/scripts/calls/fix_proposals, everything to `service_role`, nothing to `anon`.
- **Why:** this hosted project doesn't auto-grant table privileges, so even RLS-allowed reads failed with 42501. Grants pick the tables, RLS picks the rows: two layers. The anon test now expects 42501 instead of "0 rows" (stricter).
- **Alternatives:** `grant all` to anon/authenticated like older Supabase defaults (leans only on RLS).
- **Also:** `supabase test db` needs Docker even with `--linked`; ran the pgTAP file via `db query --linked` with `finish(true)` instead.