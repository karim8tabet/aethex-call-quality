"""Connect speech detection, transcription, and call quality rules."""

from dataclasses import asdict, dataclass
from typing import Protocol

import numpy as np
from numpy.typing import NDArray

from app import rules
from app.models import Event, Metrics, Segment, Speaker
from app.pipeline_config import SAMPLE_RATE
from app.transcribe import LanguageDetector, Transcriber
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


@dataclass(frozen=True)
class Turn:
    """Consecutive speech spans from one speaker."""

    speaker: Speaker
    start_s: float
    end_s: float
    spans: list[tuple[float, float]]


def group_into_turns(spans: list[tuple[Speaker, float, float]]) -> list[Turn]:
    """Group time-ordered spans into consecutive turns by speaker."""
    turns: list[Turn] = []
    for speaker, start_s, end_s in sorted(spans, key=lambda span: span[1]):
        if turns and turns[-1].speaker == speaker:
            previous = turns[-1]
            turns[-1] = Turn(
                speaker,
                previous.start_s,
                max(previous.end_s, end_s),
                [*previous.spans, (start_s, end_s)],
            )
        else:
            turns.append(Turn(speaker, start_s, end_s, [(start_s, end_s)]))
    return turns


def drop_pre_call_speech(segments: list[Segment]) -> list[Segment]:
    """Remove caller audio picked up before the agent's first word.

    The recording starts before the call does (OBS first, then "Try voice chat"),
    and the AethexAI agent always speaks first, so earlier caller "speech" is setup noise.
    """
    agent_starts = [segment.start_s for segment in segments if segment.speaker == "agent"]
    if not agent_starts:
        return segments
    call_start_s = min(agent_starts)
    return [
        segment
        for segment in segments
        if segment.speaker == "agent" or segment.end_s > call_start_s
    ]


def analyze_tracks(
    caller_audio: NDArray[np.float32],
    agent_audio: NDArray[np.float32],
    transcribe: Transcriber,
    detect_language: LanguageDetector,
    detect: SpeechDetector = detect_speech,
) -> AnalysisResult:
    """Build segments, detecting one language for each speaker turn."""
    spans: list[tuple[Speaker, float, float]] = [
        ("caller", start, end) for start, end in detect(caller_audio)
    ]
    spans.extend(("agent", start, end) for start, end in detect(agent_audio))
    segments: list[Segment] = []
    for turn in group_into_turns(spans):
        audio = caller_audio if turn.speaker == "caller" else agent_audio
        turn_start = int(turn.start_s * SAMPLE_RATE)
        turn_end = int(turn.end_s * SAMPLE_RATE)
        language, _ = detect_language(audio[turn_start:turn_end])
        for start_s, end_s in turn.spans:
            start_index = int(start_s * SAMPLE_RATE)
            end_index = int(end_s * SAMPLE_RATE)
            text = transcribe(audio[start_index:end_index], language)
            segments.append(Segment(turn.speaker, start_s, end_s, text, language))
    segments = drop_pre_call_speech(segments)
    segments.sort(key=lambda segment: segment.start_s)
    events, metrics = rules.analyze(segments)
    duration_s = round(max(len(caller_audio), len(agent_audio)) / SAMPLE_RATE, 3)
    return AnalysisResult(duration_s, segments, events, metrics)


def result_to_dict(result: AnalysisResult) -> dict[str, object]:
    """Convert the analysis result and nested dataclasses to plain data."""
    return asdict(result)
