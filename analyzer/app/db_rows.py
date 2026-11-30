"""Turn an analysis result into database rows (pure, so it is easy to test)."""

from dataclasses import dataclass
from typing import Any

from app.pipeline import AnalysisResult

Row = dict[str, Any]


@dataclass(frozen=True)
class ResultRows:
    """Rows for the three result tables of one call."""

    segments: list[Row]
    events: list[Row]
    metrics: Row


def rows_for_result(call_id: str, org_id: str, result: AnalysisResult) -> ResultRows:
    """Map segments, events and metrics to rows; every row carries org_id for RLS."""
    owner = {"call_id": call_id, "org_id": org_id}
    segments = [
        {
            **owner,
            "speaker": segment.speaker,
            "start_s": segment.start_s,
            "end_s": segment.end_s,
            "text": segment.text,
            "language": segment.language,
        }
        for segment in result.segments
    ]
    events = [
        {
            **owner,
            "type": event.type,
            "at_s": event.at_s,
            "value_s": event.value_s,
            "ok": event.ok,
            "details": event.details,
        }
        for event in result.events
    ]
    metrics = {
        **owner,
        "avg_reply_delay_s": result.metrics.avg_reply_delay_s,
        "p90_reply_delay_s": result.metrics.p90_reply_delay_s,
        "interruptions_total": result.metrics.interruptions_total,
        "interruptions_handled": result.metrics.interruptions_handled,
        "language_switches_total": result.metrics.language_switches_total,
        "language_switches_followed": result.metrics.language_switches_followed,
    }
    return ResultRows(segments, events, metrics)
