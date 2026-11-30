import { formatTime } from "@/lib/calls/format";
import { describeEvent } from "@/lib/calls/describe";
import { toPercent, minuteTicks } from "@/lib/calls/timeline";
import { issueKind } from "@/lib/calls/issues";

type Segment = {
  id: number;
  speaker: string;
  start_s: number;
  end_s: number;
  text: string;
  language: string | null;
};
type Event = {
  id: number;
  type: string;
  at_s: number;
  value_s: number | null;
  ok: boolean;
  details: unknown;
};

export default function Timeline({
  segments,
  events,
  duration,
  onSeek,
}: {
  segments: Segment[];
  events: Event[];
  duration: number;
  onSeek: (at_s: number) => void;
}) {
  const ticks = minuteTicks(duration);
  // viewBox is 1000 wide: the first 100 units hold the lane labels, the other 900 are the call.
  const height = 92;
  return (
    <div className="overflow-x-auto">
      <svg
        className="h-28 w-full min-w-[560px]"
        viewBox={`0 0 1000 ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Call timeline, ${segments.length} speech segments and ${events.length} events`}
      >
        {[
          { speaker: "caller", y: 12, label: "Caller", color: "#0f766e" },
          { speaker: "agent", y: 42, label: "Agent", color: "#4f46e5" },
        ].map((lane) => (
          <g key={lane.speaker}>
            <text x="0" y={lane.y + 12} fontSize="10" fill="currentColor">
              {lane.label}
            </text>
            {segments
              .filter((segment) => segment.speaker === lane.speaker)
              .map((segment) => (
                <rect
                  key={segment.id}
                  x={100 + toPercent(segment.start_s, duration) * 9}
                  y={lane.y}
                  width={Math.max(
                    1,
                    (toPercent(segment.end_s, duration) -
                      toPercent(segment.start_s, duration)) *
                      9,
                  )}
                  height="16"
                  rx="3"
                  fill={lane.color}
                >
                  <title>{segment.text}</title>
                </rect>
              ))}
          </g>
        ))}
        {events
          .filter((event) => issueKind(event))
          .map((event) => {
            const x = 100 + toPercent(event.at_s, duration) * 9;
            return (
              <g
                key={event.id}
                onClick={() => onSeek(event.at_s)}
                className="cursor-pointer"
              >
                <title>{describeEvent(event)}</title>
                <line
                  x1={x}
                  x2={x}
                  y1="7"
                  y2="64"
                  stroke="#dc2626"
                  strokeWidth="2"
                />
                <path
                  d={`M ${x - 4} 7 L ${x + 4} 7 L ${x} 13 Z`}
                  fill="#dc2626"
                />
              </g>
            );
          })}
      </svg>
      <div className="relative ml-[10%] flex h-5 min-w-[504px] justify-between text-xs text-neutral-500">
        {ticks.map((tick) => (
          <span
            key={tick}
            style={{ left: `${toPercent(tick, duration)}%` }}
            className="absolute -translate-x-1/2"
          >
            {formatTime(tick)}
          </span>
        ))}
      </div>
    </div>
  );
}
