import pytest

from app.analyze_file import main


def test_missing_audio_returns_error(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["missing_caller.wav", "missing_agent.wav"]) == 1
    assert "audio file not found" in capsys.readouterr().err
