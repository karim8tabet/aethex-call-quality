"""Connect speech detection, transcription, and call quality rules."""

from dataclasses import asdict, dataclass
from typing import Protocol

import numpy as np
from numpy.typing import NDArray

from app import rules
from app.models import Event, Metrics, Segment, Speaker
from app.pipeline_config import SAMPLE_RATE
from app.transcribe import Transcriber
from app.vad import detect_speech


class SpeechDetector(Protocol):
    """Callable that returns speech spans in seconds."""

    def __call__(self, audio: NDArray[np.float32]) -> list[tuple[float, float]]: ...


@dataclass(frozen=True)
class AnalysisResult:
    """All segments, events, metrics, and duration for a call."""

    duration_s: float
    segments: list[Segment]
    events: list[Event]
    metrics: Metrics


def build_segments(
    speaker: Speaker,
    audio: NDArray[np.float32],
    detect: SpeechDetector,
    transcribe: Transcriber,
) -> list[Segment]:
    """Detect and transcribe every speech interval from one speaker."""
    segments: list[Segment] = []
    for start_s, end_s in detect(audio):
        start_index = int(start_s * SAMPLE_RATE)
        end_index = int(end_s * SAMPLE_RATE)
        piece = transcribe(audio[start_index:end_index])
        segments.append(Segment(speaker, start_s, end_s, piece.text, piece.language))
    return segments


def analyze_tracks(
    caller_audio: NDArray[np.float32],
    agent_audio: NDArray[np.float32],
    transcribe: Transcriber,
    detect: SpeechDetector = detect_speech,
) -> AnalysisResult:
    """Build segments for both speakers and calculate events and metrics."""
    segments = build_segments("caller", caller_audio, detect, transcribe)
    segments.extend(build_segments("agent", agent_audio, detect, transcribe))
    segments.sort(key=lambda segment: segment.start_s)
    events, metrics = rules.analyze(segments)
    duration_s = round(max(len(caller_audio), len(agent_audio)) / SAMPLE_RATE, 3)
    return AnalysisResult(duration_s, segments, events, metrics)


def result_to_dict(result: AnalysisResult) -> dict[str, object]:
    """Convert the analysis result and nested dataclasses to plain data."""
    return asdict(result)
