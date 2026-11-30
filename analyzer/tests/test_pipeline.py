import json

import numpy as np
import pytest

from app.models import Segment
from app.pipeline import analyze_tracks, drop_pre_call_speech, result_to_dict
from app.transcribe import TranscriptPiece


def test_pipeline_builds_interruption_from_both_tracks() -> None:
    caller_audio = np.zeros(9 * 16000, dtype=np.float32)
    agent_audio = np.zeros(10 * 16000, dtype=np.float32)
    spans = {id(caller_audio): [(2.9, 4.0)], id(agent_audio): [(0.0, 8.0)]}

    def detect(audio: np.ndarray) -> list[tuple[float, float]]:
        return spans[id(audio)]

    pieces = iter(
        [
            TranscriptPiece("stop please", "en", 0.9),
            TranscriptPiece("one two three", "en", 0.9),
        ]
    )
    slice_lengths: list[int] = []

    def transcribe(audio: np.ndarray) -> TranscriptPiece:
        slice_lengths.append(len(audio))
        return next(pieces)

    result = analyze_tracks(caller_audio, agent_audio, transcribe, detect)
    interruption = next(event for event in result.events if event.type == "interruption")
    assert interruption.value_s == pytest.approx(5.1)
    assert interruption.ok is False
    assert result.duration_s == pytest.approx(10.0)
    assert [
        (segment.speaker, segment.start_s, segment.end_s, segment.text, segment.language)
        for segment in result.segments
    ] == [
        ("agent", 0.0, 8.0, "one two three", "en"),
        ("caller", 2.9, 4.0, "stop please", "en"),
    ]
    assert slice_lengths == [int(1.1 * 16000), 8 * 16000]
    json.dumps(result_to_dict(result))


def test_pipeline_slices_detected_interval() -> None:
    caller_audio = np.zeros(4 * 16000, dtype=np.float32)
    lengths: list[int] = []

    def transcribe(audio: np.ndarray) -> TranscriptPiece:
        lengths.append(len(audio))
        return TranscriptPiece("hello", None, 0.4)

    result = analyze_tracks(
        caller_audio,
        np.zeros(3 * 16000, dtype=np.float32),
        transcribe,
        lambda _: [(1.0, 2.5)] if _ is caller_audio else [],
    )
    assert lengths == [24000]
    assert result.duration_s == pytest.approx(4.0)


def test_caller_noise_before_agent_greeting_is_dropped() -> None:
    segments = [
        Segment("caller", 1.8, 13.2),  # setup noise before the call started
        Segment("agent", 36.7, 38.3, "Bonjour"),
        Segment("caller", 36.0, 37.0, "hello"),  # overlaps the greeting, so kept
        Segment("caller", 42.9, 46.7, "I run a call centre"),
    ]
    kept = drop_pre_call_speech(segments)
    assert [segment.start_s for segment in kept] == [36.7, 36.0, 42.9]


def test_without_agent_speech_nothing_is_dropped() -> None:
    segments = [Segment("caller", 0.0, 2.0)]
    assert drop_pre_call_speech(segments) == segments
