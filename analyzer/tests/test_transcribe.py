import pytest

from app.transcribe import apply_language_gate, pick_language


def test_short_language_segment_is_unknown() -> None:
    assert apply_language_gate(0.8, "fr", 0.9) is None


def test_low_probability_language_is_unknown() -> None:
    assert apply_language_gate(1.5, "fr", 0.5) is None


def test_confident_language_is_kept() -> None:
    assert apply_language_gate(1.5, "fr", 0.9) == "fr"


def test_pick_language_rescales_allowed_probabilities() -> None:
    language, probability = pick_language(
        [("yo", 0.5), ("en", 0.3), ("fr", 0.1)], ("en", "fr", "ar", "sw")
    )
    assert language == "en"
    assert probability == pytest.approx(0.75)


def test_pick_language_with_no_allowed_language() -> None:
    assert pick_language([("yo", 1.0)], ("en", "fr", "ar", "sw")) == (None, None)


def test_pick_language_with_zero_probabilities() -> None:
    assert pick_language([("en", 0.0), ("fr", 0.0)], ("en", "fr")) == (None, None)
