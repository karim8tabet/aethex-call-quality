import json

import numpy as np
import pytest

from app.models import Segment
from app.pipeline import analyze_tracks, drop_pre_call_speech, group_into_turns, result_to_dict


def test_pipeline_builds_interruption_from_both_tracks() -> None:
    caller_audio = np.zeros(9 * 16000, dtype=np.float32)
    agent_audio = np.zeros(10 * 16000, dtype=np.float32)
    spans = {id(caller_audio): [(2.9, 4.0)], id(agent_audio): [(0.0, 8.0)]}

    def detect(audio: np.ndarray) -> list[tuple[float, float]]:
        return spans[id(audio)]

    texts = iter(["one two three", "stop please"])
    slice_lengths: list[int] = []

    def transcribe(audio: np.ndarray, language: str | None) -> str:
        slice_lengths.append(len(audio))
        return next(texts)

    def detect_language(audio: np.ndarray) -> tuple[str | None, float | None]:
        return "en", 0.9

    result = analyze_tracks(caller_audio, agent_audio, transcribe, detect_language, detect)
    interruption = next(event for event in result.events if event.type == "interruption")
    assert interruption.value_s == pytest.approx(5.1)
    assert interruption.ok is False
    assert result.duration_s == pytest.approx(10.0)
    assert [(s.speaker, s.start_s, s.end_s, s.text, s.language) for s in result.segments] == [
        ("agent", 0.0, 8.0, "one two three", "en"),
        ("caller", 2.9, 4.0, "stop please", "en"),
    ]
    assert slice_lengths == [8 * 16000, int(1.1 * 16000)]
    json.dumps(result_to_dict(result))


def test_pipeline_slices_detected_interval() -> None:
    caller_audio = np.zeros(4 * 16000, dtype=np.float32)
    lengths: list[int] = []

    def transcribe(audio: np.ndarray, language: str | None) -> str:
        lengths.append(len(audio))
        return "hello"

    result = analyze_tracks(
        caller_audio,
        np.zeros(3 * 16000, dtype=np.float32),
        transcribe,
        lambda audio: ("en", 0.9),
        lambda audio: [(1.0, 2.5)] if audio is caller_audio else [],
    )
    assert lengths == [24000]
    assert result.duration_s == pytest.approx(4.0)


def test_group_into_turns_joins_consecutive_same_speaker() -> None:
    turns = group_into_turns(
        [("caller", 0, 2), ("caller", 2.5, 4), ("agent", 5, 7), ("caller", 7.5, 8)]
    )
    assert [(t.speaker, t.start_s, t.end_s, len(t.spans)) for t in turns] == [
        ("caller", 0, 4, 2),
        ("agent", 5, 7, 1),
        ("caller", 7.5, 8, 1),
    ]


def test_group_into_turns_preserves_overlapping_speaker_order() -> None:
    turns = group_into_turns([("agent", 0, 8), ("caller", 3, 4), ("agent", 8.2, 9)])
    assert [(t.speaker, t.start_s, t.end_s) for t in turns] == [
        ("agent", 0, 8),
        ("caller", 3, 4),
        ("agent", 8.2, 9),
    ]


def test_group_into_turns_empty() -> None:
    assert group_into_turns([]) == []


def test_language_is_detected_once_per_turn() -> None:
    # The agent greets first (as on real calls), then the caller speaks one turn in two pieces.
    caller = np.zeros(7 * 16000, dtype=np.float32)
    agent = np.zeros(3 * 16000, dtype=np.float32)
    spans: dict[int, list[tuple[float, float]]] = {
        id(caller): [(2.5, 4.5), (5, 7)],
        id(agent): [(0, 2)],
    }

    def detect(audio: np.ndarray) -> list[tuple[float, float]]:
        return spans[id(audio)]

    detected_lengths: list[int] = []
    languages = iter([("en", 0.9), ("fr", 0.9)])

    def detect_language(audio: np.ndarray) -> tuple[str | None, float | None]:
        detected_lengths.append(len(audio))
        return next(languages)

    transcribed_languages: list[str | None] = []

    def transcribe(audio: np.ndarray, language: str | None) -> str:
        transcribed_languages.append(language)
        return "hello"

    result = analyze_tracks(caller, agent, transcribe, detect_language, detect)
    # Two turns → two detections: the agent's 2 s greeting, then the caller's 2.5–7 s turn.
    assert detected_lengths == [32000, 72000]
    assert [s.language for s in result.segments] == ["en", "fr", "fr"]
    assert transcribed_languages == ["en", "fr", "fr"]


def test_caller_noise_before_agent_greeting_is_dropped() -> None:
    segments = [
        Segment("caller", 1.8, 13.2),
        Segment("agent", 36.7, 38.3, "Bonjour"),
        Segment("caller", 36.0, 37.0, "hello"),
        Segment("caller", 42.9, 46.7, "I run a call centre"),
    ]
    kept = drop_pre_call_speech(segments)
    assert [segment.start_s for segment in kept] == [36.7, 36.0, 42.9]


def test_without_agent_speech_nothing_is_dropped() -> None:
    segments = [Segment("caller", 0.0, 2.0)]
    assert drop_pre_call_speech(segments) == segments
