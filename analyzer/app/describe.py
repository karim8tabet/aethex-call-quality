"""Format analysis events as readable one-line descriptions."""

from app.models import Event


def format_time(seconds: float) -> str:
    """Format elapsed seconds as minutes and whole seconds."""
    whole_seconds = int(seconds)
    minutes, remaining_seconds = divmod(whole_seconds, 60)
    return f"{minutes}:{remaining_seconds:02d}"


def describe_event(event: Event) -> str:
    """Describe one event using its type, status, and rule details."""
    time = format_time(event.at_s)
    if event.type == "reply":
        if event.details.get("issue") == "no_reply":
            return f"{time} no reply: caller spoke again before the agent answered"
        delay = event.value_s or 0.0
        if event.details.get("issue") == "slow_reply":
            return f"{time} slow reply: agent took {delay:.1f} s"
        return f"{time} agent replied after {delay:.1f} s"
    if event.type == "interruption":
        duration = event.value_s or 0.0
        if event.details.get("issue") == "ignored_interruption":
            return f"{time} caller interrupted, agent kept talking {duration:.1f} s"
        return f"{time} caller interrupted, agent stopped after {duration:.1f} s"
    languages = f"{event.details.get('from', '')} → {event.details.get('to', '')}"
    if event.details.get("reason") == "no_agent_reply":
        return f"{time} caller switched {languages}, agent never replied"
    if event.details.get("issue") == "missed_language_switch":
        return f"{time} caller switched {languages}, agent did not follow"
    return f"{time} caller switched {languages}, agent followed"
