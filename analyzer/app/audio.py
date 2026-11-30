"""Load audio files as mono float32 samples."""

from pathlib import Path
from typing import cast

import numpy as np
from faster_whisper.audio import decode_audio
from numpy.typing import NDArray

from app.pipeline_config import SAMPLE_RATE


def load_track(path: str | Path) -> NDArray[np.float32]:
    """Decode one audio file at the sample rate required by Whisper."""
    audio_path = Path(path)
    if not audio_path.is_file():
        raise FileNotFoundError(f"audio file not found: {path}")
    return cast(NDArray[np.float32], decode_audio(str(audio_path), sampling_rate=SAMPLE_RATE))
