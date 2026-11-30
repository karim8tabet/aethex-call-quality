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
