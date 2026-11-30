import wave
from pathlib import Path

import numpy as np
import pytest

from app.audio import load_track


def test_load_track_decodes_a_real_wav_file(tmp_path: Path) -> None:
    # Decodes an actual file, so a broken audio library version fails here, not on a real call.
    path = tmp_path / "half_second.wav"
    with wave.open(str(path), "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(16000)
        wav_file.writeframes(np.zeros(8000, dtype=np.int16).tobytes())

    audio = load_track(path)

    assert audio.dtype == np.float32
    assert len(audio) == pytest.approx(8000, abs=10)


def test_load_track_missing_file_raises() -> None:
    with pytest.raises(FileNotFoundError, match="audio file not found"):
        load_track("does_not_exist.wav")
