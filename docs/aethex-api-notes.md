# AethexAI API notes (from public docs, 2026-11-29)

Source: https://developers.aethexai.com/docs. Nothing here has been tested against the real API (no key).

## Basics
- Base URL `https://api.aethexai.com/api/v1`. Auth header `X-API-Key: ae_live_...` (or `Authorization: Bearer`).
- Rate limits: 60 requests/min, 10,000/day per key. 429 includes `Retry-After`.

## Transcript (`GET /conversations/:conversation_id/transcript`)
Bare array of turns. Fields: `id`, `turn_index`, `role` (`user` | `assistant` | `human_agent`), `text`, `text_raw`,
`estimated_text_spoken`, `interrupted_after_ms`, `stt_latency_ms`, `llm_latency_ms`, `tts_latency_ms`, `total_latency_ms`,
`start_ms` (may be null), `tool_calls`, `confidence`, `kind`, `created_at`.
- **Not in docs:** per-turn language, turn end time.

## Audio
- `GET /conversations/:conversation_id/audio` → `{ url, format: "wav", expires_in: 3600 }`. One file (docs don't mention separate tracks).

## Webhooks
- `POST` with JSON body; event type in header `X-Aethex-Event`; every payload has `event_id`.
- Signature header `X-Aethex-Signature: t=<unix>,v1=<hmac_hex>`, HMAC-SHA256 over `"<t>.<raw_body>"`. Reject if older than 300 s.
- At-least-once delivery → dedupe on `event_id`.
- `call.ended`: `call_id`, `conversation_id`, `agent_id`, `status`, `direction`, `from_number`, `to_number`, `duration_seconds`,
  `cost_cents`, `started_at`, `ended_at`, `transcript`, `transcript_text`, `batch_id`, `batch_recipient_index`, `metadata`,
  `metadata_truncated`, `transcript_truncated`, `timestamp`.
- `recording.ready`: `call_id`, `conversation_id`, `audio_url`, `size_bytes`, `recording_region`, `timestamp`.

## Agent settings that exist
`name`, `system_prompt`, `first_message`, `voice_id`, `language`, `dialect_style`, `temperature` (0–2), `max_tokens`,
`max_duration_seconds`, `call_time_warning_seconds`, `llm_model`, `end_call_enabled`, `transfer_routes`, `transfer_mode`,
`keypad_capture_enabled`.
- **Not in docs:** any barge-in, interruption, endpointing, VAD or turn-taking setting.

## Languages
- API: `english`, `french`. Arabic, Swahili, Hausa, Amharic, local dialects: enterprise only (403 `language_not_available`).

## Billing
- Credits: 4,000 per minute of voice. No dollar price on the docs page.

## What this repo implements from these docs (all UNTESTED, no API key)
- `POST /api/webhooks/aethex` (`web/app/api/webhooks/aethex/route.ts`): signature + 300 s check, dedupe on `event_id`, stores `call.ended` / `recording.ready` in `webhook_events`. Not processed further yet.
- Cost estimate: 4,000 credits per voice minute (`web/lib/calls/progress.ts`).
- Fix proposals use only `system_prompt`, `first_message`, `temperature`, `max_tokens`, `llm_model` (`web/lib/llm/suggestFix.ts`).