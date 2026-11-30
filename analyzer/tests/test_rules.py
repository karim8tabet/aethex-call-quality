import pytest

from app.models import Event, Metrics, Segment
from app.rules import (
    analyze,
    compute_metrics,
    find_interruption_events,
    find_language_switch_events,
    find_reply_events,
    is_filler_only,
)


def seg(speaker: str, start: float, end: float, text: str = "", lang: str | None = None) -> Segment:
    return Segment(speaker=speaker, start_s=start, end_s=end, text=text, language=lang)  # type: ignore[arg-type]


def test_quick_reply() -> None:
    events = find_reply_events([seg("caller", 0, 2), seg("agent", 2.8, 5)])
    assert len(events) == 1
    assert events[0].value_s == pytest.approx(0.8)
    assert events[0].ok is True
    assert events[0].details == {}


def test_slow_reply() -> None:
    event = find_reply_events([seg("caller", 0, 2), seg("agent", 4, 6)])[0]
    assert event.value_s == pytest.approx(2.0)
    assert event.ok is False
    assert event.details == {"issue": "slow_reply"}


def test_reply_at_slow_threshold_is_ok() -> None:
    event = find_reply_events([seg("caller", 0, 2), seg("agent", 3.5, 5)])[0]
    assert event.value_s == pytest.approx(1.5)
    assert event.ok is True


def test_caller_continuation_replaces_mid_turn_reply() -> None:
    events = find_reply_events([seg("caller", 0, 2), seg("caller", 2.8, 4), seg("agent", 5, 7)])
    assert len(events) == 1
    assert events[0].at_s == pytest.approx(4.0)
    assert events[0].value_s == pytest.approx(1.0)


def test_no_reply_then_reply() -> None:
    events = find_reply_events([seg("caller", 0, 2), seg("caller", 6, 7), seg("agent", 8, 9)])
    assert len(events) == 2
    assert events[0].at_s == pytest.approx(2.0)
    assert events[0].value_s is None
    assert events[0].ok is False
    assert events[0].details == {"issue": "no_reply"}
    assert events[1].at_s == pytest.approx(7.0)
    assert events[1].value_s == pytest.approx(1.0)
    assert events[1].ok is True


def test_call_end_after_caller_has_no_reply_event() -> None:
    assert find_reply_events([seg("caller", 0, 2)]) == []


def test_quick_interruption_is_handled_and_not_a_reply() -> None:
    segments = [seg("agent", 0, 2.6), seg("caller", 2, 3.5, "wait")]
    events = find_interruption_events(segments)
    assert len(events) == 1
    assert events[0].at_s == pytest.approx(2.0)
    assert events[0].value_s == pytest.approx(0.6)
    assert events[0].ok is True
    assert find_reply_events(segments) == []


def test_ignored_interruption_includes_caller_text() -> None:
    event = find_interruption_events([seg("agent", 0, 8), seg("caller", 2.9, 4, "stop please")])[0]
    assert event.at_s == pytest.approx(2.9)
    assert event.value_s == pytest.approx(5.1)
    assert event.ok is False
    assert event.details == {"caller_text": "stop please", "issue": "ignored_interruption"}


def test_short_caller_speech_is_not_an_interruption() -> None:
    assert find_interruption_events([seg("agent", 0, 8), seg("caller", 3, 3.4, "no I want")]) == []


@pytest.mark.parametrize(
    "text",
    [
        "mhm",
        "D'accord.",
        "d\u2019accord",
        "ok, ok",
        "\u0646\u0639\u0645",
        "\u0646\u0639\u0645\u061f",
        "\u0637\u064a\u0628\u060c \u0627\u0647",
        "mhm\u2026",
        "Uh-huh!",
    ],
)
def test_filler_backchannels_are_not_interruptions(text: str) -> None:
    assert find_interruption_events([seg("agent", 0, 8), seg("caller", 3, 4, text)]) == []


def test_filler_detection_requires_all_tokens() -> None:
    assert is_filler_only("") is False
    assert is_filler_only("ok wait") is False


def test_agent_talking_over_caller_produces_no_events() -> None:
    segments = [seg("caller", 0, 3), seg("agent", 2, 5)]
    assert find_reply_events(segments) == []
    assert find_interruption_events(segments) == []
    assert find_language_switch_events(segments) == []


def test_language_switch_followed_by_matching_agent_language() -> None:
    events = find_language_switch_events(
        [
            seg("caller", 0, 2, "I need help", "en"),
            seg("agent", 3, 5, lang="en"),
            seg("caller", 6, 8, "je voudrais", "fr"),
            seg("agent", 9, 11, lang="fr"),
        ]
    )
    assert len(events) == 1
    assert events[0].at_s == pytest.approx(6.0)
    assert events[0].ok is True
    assert events[0].details == {"from": "en", "to": "fr"}


def test_language_switch_missed_by_agent() -> None:
    event = find_language_switch_events(
        [
            seg("caller", 0, 2, "I need help", "en"),
            seg("agent", 3, 5, lang="en"),
            seg("caller", 6, 8, "je voudrais", "fr"),
            seg("agent", 9, 11, lang="en"),
        ]
    )[0]
    assert event.ok is False
    assert event.details == {"from": "en", "to": "fr", "issue": "missed_language_switch"}


def test_missing_language_between_same_languages_is_not_a_switch() -> None:
    events = find_language_switch_events(
        [
            seg("caller", 0, 2, "hello", "en"),
            seg("agent", 2, 2.5, lang="en"),
            seg("caller", 3, 4, "", None),
            seg("caller", 5, 6, "again", "en"),
            seg("agent", 6, 7, lang="en"),
        ]
    )
    assert events == []


def test_filler_language_segment_does_not_count_as_switch() -> None:
    assert (
        find_language_switch_events(
            [seg("caller", 0, 2, "I need help", "en"), seg("caller", 3, 5, "ok", "fr")]
        )
        == []
    )


def test_language_switch_without_agent_reply() -> None:
    event = find_language_switch_events(
        [seg("caller", 0, 2, "hello", "en"), seg("caller", 3, 5, "bonjour", "fr")]
    )[0]
    assert event.ok is False
    assert event.details == {"from": "en", "to": "fr", "reason": "no_agent_reply"}


def test_metrics_average_and_nearest_rank_p90() -> None:
    events = [Event("reply", float(index), index / 10, True, {}) for index in range(1, 11)]
    events.append(Event("reply", 11.0, None, False, {"issue": "no_reply"}))
    metrics = compute_metrics(events)
    assert metrics.avg_reply_delay_s == pytest.approx(0.55)
    assert metrics.p90_reply_delay_s == pytest.approx(0.9)


def test_metrics_count_handled_interruptions_and_followed_switches() -> None:
    events = [
        Event("interruption", 1.0, 1.0, True, {}),
        Event("interruption", 2.0, 2.0, False, {}),
        Event("language_switch", 3.0, None, True, {}),
        Event("language_switch", 4.0, None, False, {}),
        Event("language_switch", 5.0, None, True, {}),
    ]
    metrics = compute_metrics(events)
    assert (metrics.interruptions_total, metrics.interruptions_handled) == (2, 1)
    assert (metrics.language_switches_total, metrics.language_switches_followed) == (3, 2)


def test_analyze_empty_segments() -> None:
    events, metrics = analyze([])
    assert events == []
    assert metrics == Metrics(None, None, 0, 0, 0, 0)


def test_analyze_sorts_segments_and_events() -> None:
    segments = [
        seg("agent", 0, 8),
        seg("caller", 2.9, 4, "stop please"),
        seg("caller", 10, 12),
        seg("agent", 12.8, 14),
    ]
    events, _ = analyze(list(reversed(segments)))
    assert [event.type for event in events] == ["interruption", "reply"]
    assert [event.at_s for event in events] == [pytest.approx(2.9), pytest.approx(12.0)]


def test_invalid_segment_timing_raises_value_error() -> None:
    with pytest.raises(ValueError):
        find_reply_events([seg("caller", 2, 1)])
