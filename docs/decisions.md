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
## 2026-11-30: Dashboard plays both tracks in sync; language marked experimental
- **What:** call page plays caller.wav and agent.wav together (two audio elements, one control); clicking an issue seeks both to 1 s before it. Language tags, the switch tile and "missed language switch" are labelled experimental.
- **Why:** recordings are two tracks, so playing one would hide half the call. Whisper mislabels accented English (Femi → Yoruba), so language can't be a headline metric yet.
- **Alternatives:** mix the tracks into one file in the analyzer (extra storage, extra step); hide language completely (loses the multilingual angle).

## 2026-11-30: Turned off cacheComponents / partialPrefetching
- **What:** removed both from `web/next.config.ts`.
- **Why:** `next build` failed: with cacheComponents every page reading cookies outside `<Suspense>` is an error, and every page here is per-user. Without it, cookies make a page render per request (all data pages show as dynamic in the build).
- **Alternatives:** Suspense boundaries around each page's data (more code, no benefit for per-user pages); `loading.tsx`, `connection()` and `instant = false` were tried in dev and didn't clear the errors.

## 2026-11-30: Recorded times shown in the call centre's time zone
- **What:** `formatRecordedAt` formats in America/Toronto.
- **Why:** pages render on the server, which is UTC on Vercel, so 12:07 would show as 5:07 PM.
- **Alternatives:** format in the browser (needs a client component per timestamp).
## 2026-11-30: Suggest a fix with Groq, validated twice, never applied
- **What:** `web/lib/llm/suggestFix.ts` sends the call's issue sentences, metrics and transcript to Groq `openai/gpt-oss-20b` with strict JSON schema output; zod re-checks it. Only `system_prompt`, `first_message`, `temperature` (0-2), `max_tokens` and `llm_model` (doc example names only) can change. Saved in `fix_proposals` as "Not applied"; admins can reject.
- **Why:** model output is untrusted, so an invented setting or out-of-range value is rejected before it's stored. No barge-in/endpointing setting exists in the AethexAI docs, so interruption fixes are prompt or model changes. Language settings are excluded (language detection is experimental).
- **Privacy:** transcripts of my own test calls go to Groq; real customer calls would need a data agreement first.
- **Alternatives:** OpenAI/Claude APIs (paid), applying the change via the AethexAI API (no key, and we can't edit the demo agent).
## 2026-11-30: Progress chart by run order; credits estimate from the docs rate
- **What:** `/progress` plots p90 reply delay and % interruptions handled for one test script, one line per agent version, x spaced by run order. Calls show est. credits = duration / 60 x 4,000.
- **Why:** "is it getting better" needs the same script compared across runs; language is experimental so it's left out. The docs give credits per voice minute but no dollar price, so we show credits only.
- **Alternatives:** chart library (new dependency for two small charts), real-time x axis (runs minutes apart bunch together).

## 2026-11-30: Webhook receiver with the service-role key, server-only (UNTESTED)
- **What:** `POST /api/webhooks/aethex` verifies `X-Aethex-Signature` (HMAC-SHA256 of `t.raw_body`, constant-time compare, 300 s window), stores the event in `webhook_events` keyed on `event_id` (retry = duplicate, still 200). Writes with the service-role key via `lib/supabase/admin.ts` only; `proxy.ts` lets `/api/webhooks/*` through without a session.
- **Why:** the webhook has no signed-in user, so RLS can't authorize it; the signature is the authentication. Events are stored, not processed: turning call.ended into an analyzed call needs their audio (one mixed file per the docs).
- **Alternatives:** security-definer SQL function called with the anon key (anyone with the public key could call it).
## 2026-11-30: CI on GitHub Actions, no secrets, no Prettier gate
- **What:** `.github/workflows/ci.yml` runs web (lint, typecheck, Vitest, build) and analyzer (ruff, mypy, pytest) on every push and PR. The build gets placeholder `NEXT_PUBLIC_SUPABASE_*` values.
- **Why:** the same checks I run locally, so "done" means the same thing on GitHub. CI never needs a real key; the real-audio test skips itself without local recordings. Prettier isn't gated because early files were never formatted, and reformatting them would be an unrelated diff.
- **Alternatives:** Vercel's build as the only check (no tests, no Python), storing Supabase keys as GitHub secrets (not needed for these checks).
