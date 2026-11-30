"""Immutable data models used by the analyzer rules."""

from dataclasses import dataclass, field
from typing import Literal

Speaker = Literal["caller", "agent"]
EventType = Literal["reply", "interruption", "language_switch"]


@dataclass(frozen=True)
class Segment:
    """One speaker's speech interval and optional transcript metadata."""

    speaker: Speaker
    start_s: float
    end_s: float
    text: str = ""
    language: str | None = None

    @property
    def duration_s(self) -> float:
        """Return the segment's duration in seconds."""
        return self.end_s - self.start_s


@dataclass(frozen=True)
class Event:
    """One detected reply, interruption, or language switch."""

    type: EventType
    at_s: float
    value_s: float | None
    ok: bool
    details: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class Metrics:
    """Aggregate reply, interruption, and language-switch measurements."""

    avg_reply_delay_s: float | None
    p90_reply_delay_s: float | None
    interruptions_total: int
    interruptions_handled: int
    language_switches_total: int
    language_switches_followed: int
