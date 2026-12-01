# Aethex Call Quality

[![CI](https://github.com/karim8tabet/aethex-call-quality/actions/workflows/ci.yml/badge.svg)](https://github.com/karim8tabet/aethex-call-quality/actions/workflows/ci.yml)

A "Call Quality" feature for the AethexAI customer dashboard, built the way I'd build it as an intern.

**Live:** https://aethex-call-quality-six.vercel.app (sign-in required; data is private per organization).

The customer is a call-centre or operations manager running an AethexAI voice agent. Their question:
**"Is my agent good enough for real callers, and is it getting better?"**

When I called AethexAI's agent myself I noticed two things: replies often took a few seconds, and the
agent didn't always stop talking when I interrupted it. This feature turns those impressions into numbers:

1. **Measure**: for every call, the reply delay on each turn and every interruption (handled or ignored).
   Language switches are measured too, but marked **experimental**.
2. **Explain**: a timeline of both speakers plus the transcript, with each issue in plain words, e.g.
   "caller interrupted at 0:42, agent kept talking 5.1 s". Click an issue and the audio jumps there.
3. **Fix**: an LLM turns the issues into a concrete change to the agent's prompt or settings, shown as a diff.
   It is saved as a proposal and clearly marked **not applied**.
4. **Prove**: run the same test script again later and compare runs on a chart.

## Results from my real test calls

Seven calls to AethexAI's public demo agents, all following test Script A, in two rounds on Nov 30
(no demo data anywhere in this deployment):

| Agent | Run (ET) | Avg reply delay | p90 reply delay | Interruptions handled | Est. credits |
|---|---|---|---|---|---|
| Aya | 12:07 PM | 2.51 s | 2.85 s | 2 / 2 | 8,256 |
| Aya (in French) | 12:36 PM | 2.08 s | 2.63 s | 1 / 2 | 7,393 |
| Aya | 7:12 PM | 2.11 s | 2.82 s | 1 / 1 | 8,198 |
| Femi | 12:29 PM | 3.22 s | 4.39 s | 0 / 1 | 5,397 |
| Femi | 7:09 PM | 3.23 s | 4.68 s | 0 / 1 | 5,495 |
| Wairimu | 12:31 PM | 2.80 s | 4.16 s | 2 / 2 | 6,780 |
| Wairimu | 7:11 PM | 1.97 s | 4.00 s | 0 / 1 | 6,546 |

What it shows: every call is above the 1.5 s "slow reply" threshold on average, and Femi and Wairimu's
slowest replies stay around 4 s across both runs. Femi ignored the interruption in both runs.
Interruption results swing between runs because each call has only 1–2 interruptions, so the script
needs more of them before that percentage can be trusted. Credits are estimated from the docs rate
(4,000 credits per voice minute); the website demo calls were free.

## How real calls get in (no AethexAI API key)

My API key request wasn't approved in time, so calls come from the public "Try voice chat" agent on
AethexAI's website. I record each call in OBS with two audio tracks (my mic, the agent), split them into
`caller.wav` and `agent.wav` with ffmpeg, and upload them. Code that would use the AethexAI API (the
`call.ended` webhook receiver) is written only from their public docs and marked **untested**.

## Architecture

```mermaid
flowchart LR
  OBS["OBS recording<br/>2 audio tracks"] -->|ffmpeg| WAV["caller.wav + agent.wav"]
  WAV -->|upload page| WEB["Next.js dashboard<br/>(Vercel)"]
  WEB <-->|"auth, RLS per org"| DB[("Supabase<br/>Postgres + Storage")]
  DB -->|uploaded calls| AN["Python analyzer<br/>(runs locally)<br/>VAD + Whisper + rules"]
  AN -->|segments, events, metrics| DB
  WEB -->|"issues + transcript<br/>(server only)"| LLM["Groq LLM"]
  LLM -->|"proposal (not applied)"| WEB
  AE["AethexAI call.ended<br/>webhook (untested)"] -.->|signed POST| WEB
```

- **Analyzer** (`analyzer/`): runs voice activity detection (Silero, bundled with faster-whisper) on each
  track separately, transcribes each turn with its language, then applies the measurement rules
  (`app/rules.py`, thresholds in `app/rules_config.py`). Pure functions with pytest tests.
- **Dashboard** (`web/`): Next.js App Router + TypeScript. Calls list, call page (timeline, issues,
  transcript, synced audio), suggest-a-fix, progress chart. API keys stay on the server.
- **Database** (`supabase/`): organizations → members (owner / admin / viewer) → agents → calls. Every
  table has `org_id`; row-level security lets members read their org, admins write, viewers only read.
  The RLS test (`supabase/tests/rls_test.sql`) checks another org's user sees nothing and a viewer can't insert.

## Where this fits in AethexAI's dashboard

A "Call Quality" tab next to each agent. With the real API it would fill itself: the `call.ended` and
`recording.ready` webhooks (already received and signature-checked here) would point to the recording,
the analyzer would score it, and the manager would see new issues without uploading anything. An
accepted fix proposal would become a new agent version to test (for example `POST /agents` with the
proposed prompt, the one agent endpoint I could confirm in the docs), and the progress chart would show
whether that version actually got better. The analyzer works on two separate tracks; the docs describe one
mixed recording, so that path would need speaker separation first.

## Setup (Windows, PowerShell)

Needs Node 22+, Python 3.12, a Supabase project and the Supabase CLI (`npx supabase@2`).

1. **Database**: `npx supabase@2 link`, then `npx supabase@2 db push --linked` (applies `supabase/migrations`).
2. **Web**: copy `web/.env.example` to `web/.env.local` and fill in the values (names only are committed).
   ```powershell
   cd web; npm ci; npm run dev
   ```
   Sign up at http://localhost:3000/login, then add yourself to the seed org:
   `analyzer\.venv\Scripts\python -m app.add_member you@example.com --role owner` (from `analyzer/`).
3. **Analyzer**: copy `analyzer/.env.example` to `analyzer/.env`.
   ```powershell
   cd analyzer; py -3.12 -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt
   ```
   Analyze uploaded calls once, or keep watching:
   ```powershell
   .venv\Scripts\python -m app.worker --watch
   ```
   Or analyze a local pair of files: `.venv\Scripts\python -m app.analyze_file caller.wav agent.wav`.
4. **Checks** (also run by GitHub Actions): `npm run lint`, `npm run typecheck`, `npm test`,
   `npm run build` in `web/`; `ruff check .`, `mypy .`, `pytest` in `analyzer/`.

The deployed site (Vercel, root directory `web`) reads the same hosted Supabase, so it shows the calls I
analyzed locally. The analyzer itself is not deployed (Whisper on CPU is too heavy for serverless).

## Key decisions

Logged with date, reason and alternatives in [docs/decisions.md](docs/decisions.md). The main ones:
two-track recording instead of speaker diarization; thresholds in one config file; the LLM's output is
validated twice (JSON schema + zod) and limited to settings that exist in AethexAI's docs; the webhook
uses the service-role key only in one server file; no chart library. What the AethexAI docs do and don't
say is in [docs/aethex-api-notes.md](docs/aethex-api-notes.md).

## Limitations

- Thresholds (1.5 s slow reply, 0.7 s minimum interruption, 1.0 s to stop) are starting guesses, easy to tune.
- Language detection is experimental: short turns are marked "unknown", and only EN / FR / AR / SW are detected.
- The AethexAI docs have no barge-in or endpointing settings, so interruption fixes can only be prompt or
  model changes.
- Fix proposals are never applied (I can't edit the demo agents).
- Anything that calls the AethexAI API is untested (no key). Seven calls is a small sample.
