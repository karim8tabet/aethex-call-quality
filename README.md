# Aethex Call Quality

A "Call Quality" feature for an AethexAI voice-agent dashboard. It answers one question for a call-centre manager:
**"Is my agent good enough for real callers, and is it getting better?"**

It works in four steps:

1. **Measure**: for every call, the reply delay on each turn, every interruption (handled or ignored) and every language switch (followed or missed).
2. **Explain**: show the exact moments on a timeline and transcript, e.g. "caller interrupted at 0:42, agent kept talking 5.1 s".
3. **Fix**: an LLM turns the issues into a suggested change to the agent's prompt or settings, shown as a diff. Saved as a proposal, **not applied**.
4. **Prove**: compare runs of the same test script over time.

> Status: work in progress. Sections marked _TODO_ are filled in as milestones land.

## How real calls get in (no AethexAI API key)

My API key request wasn't approved in time, so calls come from the public "Try voice chat" agent on AethexAI's website:
I record each call in OBS with two audio tracks (my mic, the agent), split them into `caller.wav` and `agent.wav` with ffmpeg,
and upload them. Code that would use the AethexAI API is written only from their public docs and marked **untested**.

## Repo layout

| Folder | What |
|---|---|
| `web/` | Next.js (App Router) + TypeScript + Tailwind: dashboard and API routes |
| `analyzer/` | Python service: voice activity detection, transcription with language, measurement rules |
| `docs/` | Decisions log and notes |

## Architecture

_TODO (M7): Mermaid diagram._

## Setup

_TODO._

## Limitations

- Measurement thresholds (1.5 s slow reply, 0.7 s interruption, 1.0 s to stop) are starting guesses, easy to tune.
- Any demo data is labelled "demo data" in the UI.
