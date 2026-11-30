# Project: Aethex Call Quality

## Who I am and how we work
- I'm Karim, a first-year Computer Engineering student at the University of Waterloo. I have an interview with AethexAI (voice AI startup) for a Full-Stack Intern role on **Wednesday Dec 2, 10:30 AM ET**. This project is meant to show them how I'd work as their intern.
- I know Python, React, Next.js, TypeScript, Flask, Supabase/PostgreSQL (incl. row-level security) and pytest. I'm **new to**: Node.js back ends, WebRTC, webhooks, voice activity detection (VAD), CI (GitHub Actions), end-to-end tests.
- I'm vibe coding, but **I must be able to explain every line in the interview**. So:
  - Prefer simple, readable code over clever code. Small files, clear names, short comments explaining *why*.
  - At the end of each milestone, STOP and: (1) explain in plain language what you built and how the pieces connect, (2) list the files you changed, (3) ask me 3 interview-style questions about it, (4) wait for my "go" before starting the next milestone.
  - Commit at the end of each milestone with a clear message, then push.
- I'm on **Windows** (PowerShell). Give Windows commands. Project lives in `C:\dev\aethex-call-quality`. Public GitHub repo (they will look at it).

## Hard rules
- **Never invent AethexAI API endpoints, fields or settings.** Before using any part of their API, read the docs at https://developers.aethexai.com/docs (start with: quickstart, api-reference, authentication, concepts/webrtc-calls, webhooks, transcription, recordings, agents, React SDK). If something I describe isn't supported, STOP and tell me, and propose the closest alternative.
- Known from their quickstart: base URL `https://api.aethexai.com/api/v1`, auth header `X-API-Key: ae_live_...`, `POST /agents` with `name`, `system_prompt`, `first_message`, `voice_id`, `language`; `GET /voices?language=...`. Verify everything else in the docs. What the docs say (and don't) is summarized in `docs/aethex-api-notes.md`.
- **No API key** (not approved in time). Real calls come from the website "Try voice chat" agent, recorded in OBS as two tracks → `caller.wav` + `agent.wav` (ffmpeg) → uploaded. All AethexAI API code lives behind one adapter in `web/lib/aethex/`, written from the docs and marked **UNTESTED**.
- **Secrets:** API keys only in `.env.local` (git-ignored). Commit a `.env.example` with placeholder names. The AethexAI key and any LLM key are used **only on the server**, never sent to the browser. Check `git status` before every commit for secrets.
- **No fake data presented as real.** Any seed/demo data must be clearly labeled "demo data" in the UI and README. Real results come only from my real test calls.
- Don't commit audio recordings to git (they go to Supabase Storage).
- Ask me before adding paid services or anything that costs money beyond the AethexAI Hobby plan.

## What we're building (the pitch)
A new **"Call Quality" feature for the AethexAI customer dashboard**, built the way their intern would build it. The customer is a call-centre or operations manager at a business using an AethexAI voice agent. Their question: *"Is my agent good enough for real callers, and is it getting better?"*

I tested their agent as a caller and noticed (1) replies took a few seconds and (2) the agent didn't always stop when I interrupted. Their callers also switch languages mid-sentence (English/French/Arabic + local languages). The feature: **measure → explain → fix → prove**.

1. **Measure** for each call: reply delay on every turn, every interruption (handled or ignored), every language switch (followed or not).
2. **Explain**: show the exact moments on a timeline + transcript ("caller interrupted at 0:42, agent kept talking 5.1 s").
3. **Fix**: an LLM turns the issues into a concrete suggested change to the agent (prompt or any real setting the API exposes). Shown as a diff and saved as a proposal, clearly marked **"not applied"** (I can't edit their demo agent). The docs have no barge-in/endpointing settings, so interruption fixes can only be prompt or `llm_model` changes.
4. **Prove**: re-run the same test script over time and compare runs on a chart.

## Stack
- `web/`: Next.js (App Router) + TypeScript (strict) + Tailwind. API routes = the Node back end. zod for input validation. ESLint + Prettier.
- `analyzer/`: Python 3.12 service (FastAPI) in `analyzer/.venv`. faster-whisper locally, using its bundled Silero VAD (ONNX), transcribing each speech segment separately to get a language per segment (short/low-confidence segments → language unknown).
- Database, auth and file storage: Supabase (PostgreSQL + Auth + Storage). Organizations → users (roles owner/admin/viewer) → agents → calls; every table has `org_id`, row-level security per org.
- LLM for "suggest a fix": Groq free tier, server-side only, in one file (`web/lib/llm/suggestFix.ts`).
- Deploy `web/` to Vercel. The analyzer runs locally (document how); the deployed site must still show my analyzed real calls.

## Data model (every table has `org_id`, so one RLS rule covers all; adjust if needed, explain changes)
- `organizations`: id, name · `memberships`: org_id, user_id, role (owner / admin / viewer)
- `agents`: id, org_id, name, aethex_agent_id (nullable; null for the website demo agent), description
- `agent_versions`: id, org_id, agent_id, version_number, config (jsonb, only settings in the docs), kind (observed / proposal), note
- `test_scripts`: id, org_id, name, steps (jsonb: what I say, when I interrupt / switch language)
- `calls`: id, org_id, agent_version_id, test_script_id (nullable), source (obs_upload / aethex_webhook), is_demo, recorded_at, duration_s, status (uploaded / analyzing / analyzed / failed), error, caller_audio_path, agent_audio_path, aethex_call_id (unique, nullable), cost_credits_est
- `speech_segments`: id, org_id, call_id, speaker (caller / agent), start_s, end_s, text, language, language_prob
- `call_events`: id, org_id, call_id, type (reply / interruption / language_switch), at_s, value_s, ok, details (jsonb). Every event is stored; an issue is an event with `ok = false`.
- `call_metrics`: call_id, org_id, avg_reply_delay_s, p90_reply_delay_s, interruptions_total, interruptions_handled, language_switches_total, language_switches_followed
- `fix_proposals`: id, org_id, agent_version_id, call_ids, current_config, proposed_config, rationale, model, status (proposed / rejected). Never applied.
- `webhook_events`: event_id (pk, for idempotency), org_id, event_type, payload, received_at, processed_at
- RLS: members read their org; admin+ write; viewers read-only. The analyzer uses the service-role key, locally only.

## Measurement rules (put thresholds in one config file, with comments; unit-test them)
- Speech timeline: run VAD separately on the caller track and the agent track → segments.
- **Reply delay**: caller segment ends → next agent segment starts. Flag `slow_reply` if > 1.5 s.
- **Interruption**: caller speech of ≥ 0.7 s that starts while the agent is speaking. **Handled** if the agent stops within 1.0 s of the caller starting; otherwise `ignored_interruption` with how long the agent kept talking.
- **Backchannels are not interruptions**: caller speech < 0.7 s, or whose transcript is only a filler ("mhm", "ok", "yeah", "oui", "d'accord", "ah", "نعم", "اه", etc.).
- **Language switch**: the caller's turn is in a different language than their previous turn. **Followed** if the agent's next turn is in the caller's new language; otherwise `missed_language_switch`.
- These thresholds are starting guesses; say so in the README and make them easy to tune.

## Milestones (do them in order; stop after each as described above)
**M0, Setup.** Repo skeleton, `.gitignore`, `.env.example` files, README skeleton, docs, `git init`, public GitHub repo, analyzer `.venv`. (Done 2026-11-29.)

**M1, Analyzer rules.** Measurement rules as pure functions on segment lists, with pytest tests written first (slow reply, interruption handled/ignored, backchannel by length and filler, language switch followed/missed, overlap, no reply, metrics incl. p90).

**M2, Audio pipeline.** wav → VAD → per-segment transcription with language → rules → JSON. CLI for local files; FastAPI `/health` and `/analyze/{call_id}`; `analyze_pending` command that reads uploaded calls from Supabase and writes results.

**M3, Database, auth, upload.** Supabase migrations, RLS with org roles, seed one org / agent / test script, login, upload page (caller.wav + agent.wav + test script + agent version). RLS test: another org's user sees nothing; a viewer can't insert.

**M4, Dashboard.** Calls list (metrics, issue badges, demo badge). Call detail: two stacked SVG timelines with issues, events list ("caller interrupted at 0:42, agent kept talking 5.1 s"), transcript with time + language, click an issue → audio seeks.

**M5, Suggest a fix.** Groq call in `web/lib/llm/suggestFix.ts`; zod schema allows only settings from the docs; diff view; "Not applied" badge; reject button.

**M6, Prove + webhook.** Chart of the same test script over runs (p90 reply delay, % interruptions handled, % switches followed). `call.ended` webhook receiver (signature check, 300 s window, dedupe on `event_id`), marked untested. Estimated cost in credits (docs rate).

**M7, Ship.** GitHub Actions (lint, typecheck, Vitest, pytest), deploy `web/` to Vercel with hosted Supabase, README (manager-friendly intro, Mermaid diagram, setup, decisions, limitations, how it fits in AethexAI's dashboard).

Cut order if time runs short: Playwright e2e → audio seek → roles → webhook receiver → chart becomes a table. Never cut: rules + tests, real-call analysis, RLS, deploy, README. Tell me early if a milestone is turning out bigger than expected. Decisions go in `docs/decisions.md`.
