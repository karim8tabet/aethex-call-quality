"""Transcribe one speech interval and gate uncertain language guesses."""

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
from faster_whisper import WhisperModel
from numpy.typing import NDArray

from app.pipeline_config import (
    DEFAULT_WHISPER_MODEL,
    MIN_LANGUAGE_PROB,
    MIN_LANGUAGE_SEGMENT_S,
    SAMPLE_RATE,
)


@dataclass(frozen=True)
class TranscriptPiece:
    """Text and language information for one speech interval."""

    text: str
    language: str | None
    language_prob: float | None


Transcriber = Callable[[NDArray[np.float32]], TranscriptPiece]


def apply_language_gate(duration_s: float, language: str | None, prob: float | None) -> str | None:
    """Keep a language guess only when the audio and confidence are sufficient."""
    if duration_s < MIN_LANGUAGE_SEGMENT_S or prob is None or prob < MIN_LANGUAGE_PROB:
        return None
    return language


class WhisperTranscriber:
    """Load and use a local CPU Whisper model."""

    def __init__(self, model_size: str | None = None) -> None:
        """Load the selected model using CPU-friendly quantization."""
        # DEFAULT_WHISPER_MODEL already reads the WHISPER_MODEL environment variable.
        selected_model = model_size or DEFAULT_WHISPER_MODEL
        self.model = WhisperModel(selected_model, device="cpu", compute_type="int8")

    def __call__(self, audio: NDArray[np.float32]) -> TranscriptPiece:
        """Transcribe an interval and return its gated language guess."""
        segments, info = self.model.transcribe(
            audio,
            beam_size=1,
            vad_filter=False,
            condition_on_previous_text=False,
        )
        text = " ".join(segment.text.strip() for segment in segments if segment.text.strip())
        language = apply_language_gate(
            len(audio) / SAMPLE_RATE, info.language, info.language_probability
        )
        return TranscriptPiece(text, language, info.language_probability)
