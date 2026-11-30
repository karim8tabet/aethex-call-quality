import json

from app.db_rows import rows_for_result
from app.models import Event, Metrics, Segment
from app.pipeline import AnalysisResult


def make_result() -> AnalysisResult:
    return AnalysisResult(
        duration_s=10.0,
        segments=[
            Segment("agent", 0.0, 8.0, "hello", "en"),
            Segment("caller", 2.9, 4.0, "stop please", None),
        ],
        events=[
            Event("interruption", 2.9, 5.1, False, {"issue": "ignored_interruption"}),
        ],
        metrics=Metrics(None, None, 1, 0, 0, 0),
    )


def test_every_row_carries_call_and_org() -> None:
    rows = rows_for_result("call-1", "org-1", make_result())
    for row in [*rows.segments, *rows.events, rows.metrics]:
        assert row["call_id"] == "call-1"
        assert row["org_id"] == "org-1"


def test_rows_match_result_fields() -> None:
    rows = rows_for_result("call-1", "org-1", make_result())
    assert rows.segments[1] == {
        "call_id": "call-1",
        "org_id": "org-1",
        "speaker": "caller",
        "start_s": 2.9,
        "end_s": 4.0,
        "text": "stop please",
        "language": None,
    }
    assert rows.events[0]["type"] == "interruption"
    assert rows.events[0]["value_s"] == 5.1
    assert rows.events[0]["ok"] is False
    assert rows.events[0]["details"] == {"issue": "ignored_interruption"}
    assert rows.metrics["interruptions_total"] == 1
    assert rows.metrics["avg_reply_delay_s"] is None


def test_rows_are_json_serializable() -> None:
    # supabase-py sends rows as JSON, so nothing exotic (like dataclasses) may slip through.
    rows = rows_for_result("call-1", "org-1", make_result())
    json.dumps([rows.segments, rows.events, rows.metrics])
