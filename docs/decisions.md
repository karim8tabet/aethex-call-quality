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
