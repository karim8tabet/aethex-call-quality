from app.describe import describe_event, format_time
from app.models import Event


def test_format_time() -> None:
    assert format_time(42.7) == "0:42"
    assert format_time(65) == "1:05"
    assert format_time(600) == "10:00"


def test_describe_reply_ok() -> None:
    assert describe_event(Event("reply", 12, 0.8, True)) == "0:12 agent replied after 0.8 s"


def test_describe_slow_reply() -> None:
    event = Event("reply", 12, 2.0, False, {"issue": "slow_reply"})
    assert describe_event(event) == "0:12 slow reply: agent took 2.0 s"


def test_describe_no_reply() -> None:
    event = Event("reply", 12, None, False, {"issue": "no_reply"})
    assert describe_event(event) == "0:12 no reply: caller spoke again before the agent answered"


def test_describe_interruption_ok() -> None:
    event = Event("interruption", 42, 0.6, True)
    assert describe_event(event) == "0:42 caller interrupted, agent stopped after 0.6 s"


def test_describe_ignored_interruption() -> None:
    event = Event("interruption", 42, 5.1, False, {"issue": "ignored_interruption"})
    assert describe_event(event) == "0:42 caller interrupted, agent kept talking 5.1 s"


def test_describe_switch_ok() -> None:
    event = Event("language_switch", 65, None, True, {"from": "en", "to": "fr"})
    assert describe_event(event) == "1:05 caller switched en → fr, agent followed"


def test_describe_missed_language_switch() -> None:
    event = Event(
        "language_switch",
        65,
        None,
        False,
        {"from": "en", "to": "fr", "issue": "missed_language_switch"},
    )
    assert describe_event(event) == "1:05 caller switched en → fr, agent did not follow"


def test_describe_language_switch_without_reply() -> None:
    event = Event(
        "language_switch", 65, None, False, {"from": "en", "to": "fr", "reason": "no_agent_reply"}
    )
    assert describe_event(event) == "1:05 caller switched en → fr, agent never replied"
