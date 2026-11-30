import os
from pathlib import Path

import pytest

from app.audio import load_track
from app.pipeline import analyze_tracks
from app.transcribe import WhisperTranscriber
from app.vad import detect_speech


@pytest.mark.skipif(
    not os.getenv("ANALYZER_SAMPLE_DIR"), reason="sample audio directory not configured"
)
def test_real_audio_has_both_speakers() -> None:
    sample_dir = Path(os.environ["ANALYZER_SAMPLE_DIR"])
    transcriber = WhisperTranscriber()
    result = analyze_tracks(
        load_track(sample_dir / "caller.wav"),
        load_track(sample_dir / "agent.wav"),
        transcriber,
        transcriber.detect_language,
        detect_speech,
    )
    assert any(segment.speaker == "caller" for segment in result.segments)
    assert any(segment.speaker == "agent" for segment in result.segments)
