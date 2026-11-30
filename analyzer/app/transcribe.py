"""Transcribe speech using a language detected over the whole speaker turn."""

from collections.abc import Callable

import numpy as np
from faster_whisper import WhisperModel
from numpy.typing import NDArray

from app.pipeline_config import (
    ALLOWED_LANGUAGES,
    DEFAULT_WHISPER_MODEL,
    MIN_LANGUAGE_PROB,
    MIN_LANGUAGE_SEGMENT_S,
    SAMPLE_RATE,
)

Transcriber = Callable[[NDArray[np.float32], str | None], str]
LanguageDetector = Callable[[NDArray[np.float32]], tuple[str | None, float | None]]


def pick_language(
    all_probs: list[tuple[str, float]], allowed: tuple[str, ...]
) -> tuple[str | None, float | None]:
    """Choose the most likely allowed language after rescaling its probability."""
    kept = [(language, probability) for language, probability in all_probs if language in allowed]
    total = sum(probability for _, probability in kept)
    if not kept or total == 0:
        return None, None
    return max(
        ((language, probability / total) for language, probability in kept),
        key=lambda item: item[1],
    )


def apply_language_gate(duration_s: float, language: str | None, prob: float | None) -> str | None:
    """Keep a language guess only when the audio and confidence are sufficient."""
    if duration_s < MIN_LANGUAGE_SEGMENT_S or prob is None or prob < MIN_LANGUAGE_PROB:
        return None
    return language


class WhisperTranscriber:
    """Load and use a local CPU Whisper model."""

    def __init__(self, model_size: str | None = None) -> None:
        """Load the selected model using CPU-friendly quantization."""
        selected_model = model_size or DEFAULT_WHISPER_MODEL
        self.model = WhisperModel(selected_model, device="cpu", compute_type="int8")

    def detect_language(self, audio: NDArray[np.float32]) -> tuple[str | None, float | None]:
        """Detect an allowed language from the complete speaker turn."""
        _, _, all_probs = self.model.detect_language(audio)
        language, prob = pick_language(all_probs, ALLOWED_LANGUAGES)
        gated_language = apply_language_gate(len(audio) / SAMPLE_RATE, language, prob)
        return gated_language, prob

    def __call__(self, audio: NDArray[np.float32], language: str | None) -> str:
        """Transcribe an interval using the language selected for its turn."""
        segments, _ = self.model.transcribe(
            audio,
            language=language,
            beam_size=1,
            vad_filter=False,
            condition_on_previous_text=False,
        )
        return " ".join(segment.text.strip() for segment in segments if segment.text.strip())
