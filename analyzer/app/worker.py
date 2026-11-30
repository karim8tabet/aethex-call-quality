"""Analyze every uploaded call in Supabase: python -m app.worker [--watch]

The deployed website can't reach this laptop, so instead of the site calling the analyzer,
the analyzer pulls work: it looks for calls with status "uploaded", analyzes them and writes
the results back. It uses the service-role key, which bypasses row-level security, so it
must only ever run locally.
"""

import argparse
import os
import sys
import tempfile
import time
from pathlib import Path
from typing import TypedDict, cast

from dotenv import load_dotenv
from supabase import Client, create_client

from app.audio import load_track
from app.db_rows import rows_for_result
from app.pipeline import analyze_tracks
from app.transcribe import WhisperTranscriber

BUCKET = "recordings"
WATCH_INTERVAL_S = 30


class PendingCall(TypedDict):
    """The columns the worker selects from a call row."""

    id: str
    org_id: str
    caller_audio_path: str
    agent_audio_path: str


def connect() -> Client:
    """Create a service-role client from analyzer/.env."""
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in analyzer/.env")
    return create_client(url, key)


def claim(client: Client, call_id: str) -> bool:
    """Mark a call as analyzing, only if it is still "uploaded".

    The status check in the update means two workers can't both take the same call.
    """
    response = (
        client.table("calls")
        .update({"status": "analyzing", "error": None})
        .eq("id", call_id)
        .eq("status", "uploaded")
        .execute()
    )
    return len(response.data) == 1


def download(client: Client, path: str, folder: Path) -> Path:
    """Save one recording from Storage into a temporary folder."""
    target = folder / Path(path).name
    target.write_bytes(client.storage.from_(BUCKET).download(path))
    return target


def save_results(client: Client, call: PendingCall, transcriber: WhisperTranscriber) -> None:
    """Download both tracks, analyze them and replace this call's results."""
    with tempfile.TemporaryDirectory() as folder:
        caller = load_track(download(client, call["caller_audio_path"], Path(folder)))
        agent = load_track(download(client, call["agent_audio_path"], Path(folder)))
    result = analyze_tracks(caller, agent, transcriber, transcriber.detect_language)
    rows = rows_for_result(call["id"], call["org_id"], result)

    # Delete first so re-analyzing a call replaces its results instead of duplicating them.
    for table in ("speech_segments", "call_events", "call_metrics"):
        client.table(table).delete().eq("call_id", call["id"]).execute()
    if rows.segments:
        client.table("speech_segments").insert(rows.segments).execute()
    if rows.events:
        client.table("call_events").insert(rows.events).execute()
    client.table("call_metrics").insert(rows.metrics).execute()

    client.table("calls").update(
        {"status": "analyzed", "duration_s": result.duration_s, "error": None}
    ).eq("id", call["id"]).execute()


def analyze_pending(client: Client, transcriber: WhisperTranscriber) -> int:
    """Analyze all uploaded calls, oldest first. Returns how many were analyzed."""
    response = (
        client.table("calls")
        .select("id, org_id, caller_audio_path, agent_audio_path")
        .eq("status", "uploaded")
        .order("created_at")
        .execute()
    )
    # The client types rows as generic JSON; the select above guarantees this shape.
    pending = cast(list[PendingCall], response.data)
    done = 0
    for call in pending:
        if not claim(client, call["id"]):
            continue
        print(f"Analyzing call {call['id']}…", flush=True)
        try:
            save_results(client, call, transcriber)
            done += 1
            print("  done", flush=True)
        except Exception as error:  # noqa: BLE001 - any failure should mark the call, not crash
            # Record why it failed so the dashboard can show it, then move on to the next call.
            message = f"{type(error).__name__}: {error}"[:500]
            client.table("calls").update({"status": "failed", "error": message}).eq(
                "id", call["id"]
            ).execute()
            print(f"  failed: {message}", file=sys.stderr, flush=True)
    return done


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Analyze uploaded calls in Supabase.")
    parser.add_argument("--watch", action="store_true", help="keep checking every 30 s")
    args = parser.parse_args(argv)

    client = connect()
    transcriber = WhisperTranscriber()  # load the model once, reuse it for every call
    while True:
        count = analyze_pending(client, transcriber)
        print(f"Analyzed {count} call(s).", flush=True)
        if not args.watch:
            return 0
        time.sleep(WATCH_INTERVAL_S)


if __name__ == "__main__":
    raise SystemExit(main())
