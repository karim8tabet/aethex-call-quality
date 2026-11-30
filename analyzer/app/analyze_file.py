"""Analyze a caller and agent audio file from the command line."""

import argparse
import io
import json
import sys
from pathlib import Path

from app.audio import load_track
from app.describe import describe_event
from app.pipeline import analyze_tracks, result_to_dict
from app.transcribe import WhisperTranscriber


def main(argv: list[str] | None = None) -> int:
    """Load two audio tracks, analyze them, and print a readable report."""
    parser = argparse.ArgumentParser(description="Analyze a two-track call recording.")
    parser.add_argument("caller", help="caller audio file")
    parser.add_argument("agent", help="agent audio file")
    parser.add_argument("--out", type=Path, help="write analysis as JSON to this path")
    parser.add_argument("--model", help="Whisper model size (overrides WHISPER_MODEL)")
    args = parser.parse_args(argv)
    # Windows consoles default to a legacy code page; UTF-8 lets Arabic text and "→" print.
    if isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout.reconfigure(encoding="utf-8")

    try:
        caller_audio = load_track(args.caller)
        agent_audio = load_track(args.agent)
    except FileNotFoundError as error:
        print(str(error), file=sys.stderr)
        return 1

    transcriber = WhisperTranscriber(args.model)
    result = analyze_tracks(caller_audio, agent_audio, transcriber, transcriber.detect_language)
    print(f"Duration: {result.duration_s:.1f} s")
    print(f"Average reply delay: {result.metrics.avg_reply_delay_s}")
    print(f"P90 reply delay: {result.metrics.p90_reply_delay_s}")
    print(
        "Interruptions handled: "
        f"{result.metrics.interruptions_handled}/{result.metrics.interruptions_total}"
    )
    print(
        "Language switches followed: "
        f"{result.metrics.language_switches_followed}/{result.metrics.language_switches_total}"
    )
    print("Issues:")
    issues = [event for event in result.events if not event.ok]
    if issues:
        for event in issues:
            print(f"  {describe_event(event)}")
    else:
        print("  none")
    print("All events:")
    for event in result.events:
        print(f"  {describe_event(event)}")

    if args.out is not None:
        with args.out.open("w", encoding="utf-8") as output_file:
            json.dump(result_to_dict(result), output_file, ensure_ascii=False, indent=2)
            output_file.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
