"""Pure functions that turn speech segments into call quality events."""

import math
import unicodedata
from collections.abc import Sequence

from app.models import Event, Metrics, Segment
from app.rules_config import (
    FILLER_WORDS,
    HANDLED_WITHIN_S,
    MIN_INTERRUPTION_S,
    NO_REPLY_WAIT_S,
    SLOW_REPLY_S,
)


def _sorted_segments(segments: Sequence[Segment]) -> list[Segment]:
    """Validate segment times and return segments in start-time order."""
    for segment in segments:
        if segment.end_s < segment.start_s:
            raise ValueError("segment end_s must not be earlier than start_s")
    return sorted(segments, key=lambda segment: segment.start_s)


def is_filler_only(text: str) -> bool:
    """Return whether non-empty text contains only configured filler words."""
    # Speech-to-text often writes the curly apostrophe (d’accord); treat it like a plain one.
    normalized = text.lower().replace("’", "'")
    tokens: list[str] = []
    for token in normalized.split():
        # Drop punctuation (Unicode category P*, which also covers … ، ؟) but keep ' and -
        # so "d'accord" and "uh-huh" stay whole words.
        cleaned = "".join(
            character
            for character in token
            if character in "'-" or not unicodedata.category(character).startswith("P")
        )
        if cleaned:
            tokens.append(cleaned)
    return bool(tokens) and all(token in FILLER_WORDS for token in tokens)


def is_backchannel(segment: Segment) -> bool:
    """Return whether a caller segment is short or consists only of fillers."""
    return segment.duration_s < MIN_INTERRUPTION_S or is_filler_only(segment.text)


def find_reply_events(segments: Sequence[Segment]) -> list[Event]:
    """Find agent reply delays and caller waits that received no reply."""
    ordered = _sorted_segments(segments)
    events: list[Event] = []
    for caller in ordered:
        if caller.speaker != "caller":
            continue
        agent_is_talking = any(
            segment.speaker == "agent" and segment.start_s < caller.end_s < segment.end_s
            for segment in ordered
        )
        if agent_is_talking:
            continue
        next_agent = next(
            (
                segment
                for segment in ordered
                if segment.speaker == "agent" and segment.start_s >= caller.end_s
            ),
            None,
        )
        next_caller = next(
            (
                segment
                for segment in ordered
                if segment.speaker == "caller" and segment.start_s >= caller.end_s
            ),
            None,
        )
        if next_caller is not None and (
            next_agent is None or next_caller.start_s < next_agent.start_s
        ):
            if next_caller.start_s - caller.end_s > NO_REPLY_WAIT_S:
                events.append(Event("reply", caller.end_s, None, False, {"issue": "no_reply"}))
        elif next_agent is not None:
            delay = next_agent.start_s - caller.end_s
            details = {"issue": "slow_reply"} if delay > SLOW_REPLY_S else {}
            events.append(Event("reply", caller.end_s, delay, delay <= SLOW_REPLY_S, details))
    return events


def find_interruption_events(segments: Sequence[Segment]) -> list[Event]:
    """Find substantial caller speech that begins while the agent is speaking."""
    ordered = _sorted_segments(segments)
    events: list[Event] = []
    for caller in ordered:
        if caller.speaker != "caller" or is_backchannel(caller):
            continue
        for agent in ordered:
            if agent.speaker == "agent" and agent.start_s < caller.start_s < agent.end_s:
                kept_talking = agent.end_s - caller.start_s
                details = {"caller_text": caller.text}
                if kept_talking > HANDLED_WITHIN_S:
                    details["issue"] = "ignored_interruption"
                events.append(
                    Event(
                        "interruption",
                        caller.start_s,
                        kept_talking,
                        kept_talking <= HANDLED_WITHIN_S,
                        details,
                    )
                )
                break
    return events


def find_language_switch_events(segments: Sequence[Segment]) -> list[Event]:
    """Find caller language changes and check the next agent reply's language."""
    ordered = _sorted_segments(segments)
    caller_segments = [
        segment
        for segment in ordered
        if segment.speaker == "caller"
        and segment.language is not None
        and not is_filler_only(segment.text)
    ]
    events: list[Event] = []
    previous_language: str | None = None
    for caller in caller_segments:
        if previous_language is not None and caller.language != previous_language:
            details = {"from": previous_language, "to": caller.language or ""}
            next_agent = next(
                (
                    segment
                    for segment in ordered
                    if segment.speaker == "agent"
                    and segment.start_s >= caller.end_s
                    and segment.language is not None
                ),
                None,
            )
            if next_agent is None:
                details["reason"] = "no_agent_reply"
                ok = False
            else:
                ok = next_agent.language == caller.language
                if not ok:
                    details["issue"] = "missed_language_switch"
            events.append(Event("language_switch", caller.start_s, None, ok, details))
        previous_language = caller.language
    return events


def compute_metrics(events: Sequence[Event]) -> Metrics:
    """Calculate reply delay summaries and event totals from detected events."""
    reply_delays = sorted(
        event.value_s for event in events if event.type == "reply" and event.value_s is not None
    )
    if reply_delays:
        average = sum(reply_delays) / len(reply_delays)
        p90 = reply_delays[math.ceil(0.9 * len(reply_delays)) - 1]
    else:
        average = None
        p90 = None
    interruptions = [event for event in events if event.type == "interruption"]
    switches = [event for event in events if event.type == "language_switch"]
    return Metrics(
        average,
        p90,
        len(interruptions),
        sum(event.ok for event in interruptions),
        len(switches),
        sum(event.ok for event in switches),
    )


def analyze(segments: Sequence[Segment]) -> tuple[list[Event], Metrics]:
    """Find all events in any-order segments and return them with call metrics."""
    ordered = _sorted_segments(segments)
    events = find_reply_events(ordered)
    events.extend(find_interruption_events(ordered))
    events.extend(find_language_switch_events(ordered))
    events.sort(key=lambda event: event.at_s)
    return events, compute_metrics(events)
