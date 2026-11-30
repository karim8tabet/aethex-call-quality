"""Find speech intervals in an audio track."""

import numpy as np
from faster_whisper.vad import VadOptions, get_speech_timestamps
from numpy.typing import NDArray

from app.pipeline_config import (
    SAMPLE_RATE,
    VAD_MIN_SILENCE_MS,
    VAD_MIN_SPEECH_MS,
    VAD_SPEECH_PAD_MS,
)


def detect_speech(audio: NDArray[np.float32]) -> list[tuple[float, float]]:
    """Return speech start and end times in seconds."""
    options = VadOptions(
        threshold=0.5,
        min_speech_duration_ms=VAD_MIN_SPEECH_MS,
        min_silence_duration_ms=VAD_MIN_SILENCE_MS,
        speech_pad_ms=VAD_SPEECH_PAD_MS,
    )
    timestamps = get_speech_timestamps(audio, vad_options=options, sampling_rate=SAMPLE_RATE)
    return [
        (round(span["start"] / SAMPLE_RATE, 3), round(span["end"] / SAMPLE_RATE, 3))
        for span in timestamps
    ]
