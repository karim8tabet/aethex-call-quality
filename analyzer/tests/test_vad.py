import numpy as np

from app.vad import detect_speech


def test_silence_has_no_speech() -> None:
    assert detect_speech(np.zeros(2 * 16000, dtype=np.float32)) == []
