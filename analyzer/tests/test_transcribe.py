from app.transcribe import apply_language_gate


def test_short_language_segment_is_unknown() -> None:
    assert apply_language_gate(0.8, "fr", 0.9) is None


def test_low_probability_language_is_unknown() -> None:
    assert apply_language_gate(1.5, "fr", 0.5) is None


def test_confident_language_is_kept() -> None:
    assert apply_language_gate(1.5, "fr", 0.9) == "fr"
