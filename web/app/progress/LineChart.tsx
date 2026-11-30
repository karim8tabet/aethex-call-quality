import { formatRecordedAt } from "@/lib/calls/format";
import type { Point, Series } from "@/lib/calls/progress";
import { yScale } from "@/lib/calls/progress";

const COLORS = ["#4f46e5", "#0f766e", "#b45309", "#be123c"];

export default function LineChart({
  title,
  series,
  value,
  max,
  unit,
}: {
  title: string;
  series: Series[];
  value: (point: Point) => number | null;
  max: number;
  unit: string;
}) {
  const dates = [
    ...new Set(series.flatMap((item) => item.points.map((p) => p.recordedAt))),
  ].sort((a, b) => Date.parse(a) - Date.parse(b));
  // x is spaced by run order, not real time: runs minutes apart and days apart stay readable,
  // and every agent's runs line up on the same x labels.
  const index = new Map(dates.map((date, i) => [date, i]));
  const left = 48;
  const right = 544; // room for the last x label, which is centred on its point
  const top = 16;
  const bottom = 178;
  const x = (date: string) =>
    dates.length <= 1
      ? (left + right) / 2
      : left + ((index.get(date) ?? 0) / (dates.length - 1)) * (right - left);
  const y = (n: number) => top + yScale(n, max, bottom - top);
  return (
    <section className="min-w-0 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <h2 className="font-semibold">{title}</h2>
      <svg
        viewBox="0 0 600 240"
        role="img"
        aria-label={`${title}; ${series.length} agent version series`}
        className="mt-3 w-full"
      >
        {[0, 0.5, 1].map((fraction) => {
          const val = max * (1 - fraction);
          const yy = top + fraction * (bottom - top);
          return (
            <g key={fraction}>
              <line
                x1={left}
                x2={right}
                y1={yy}
                y2={yy}
                stroke="currentColor"
                opacity="0.15"
              />
              <text
                x={left - 8}
                y={yy + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
              >
                {val.toFixed(val < 10 ? 1 : 0)}
                {unit}
              </text>
            </g>
          );
        })}
        {series.map((item, i) => {
          const points = item.points.flatMap((point) => {
            const n = value(point);
            return n === null
              ? []
              : [{ point, n, x: x(point.recordedAt), y: y(n) }];
          });
          return (
            <g key={item.key}>
              {points.length > 1 && (
                <polyline
                  points={points.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="none"
                  stroke={COLORS[i % COLORS.length]}
                  strokeWidth="2"
                />
              )}
              {points.map(({ point, n, x: px, y: py }) => (
                <circle
                  key={point.callId}
                  cx={px}
                  cy={py}
                  r="4"
                  fill={COLORS[i % COLORS.length]}
                >
                  <title>{`${item.label}, ${formatRecordedAt(point.recordedAt)}: ${Number.isInteger(n) ? n : n.toFixed(1)}${unit}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {dates.map((date) => (
          <text
            key={date}
            x={x(date)}
            y="199"
            textAnchor="middle"
            fontSize="9"
            fill="currentColor"
          >
            {new Date(date).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZone: "America/Toronto",
            })}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
        {series.map((item, i) => (
          <span key={item.key} className="inline-flex items-center gap-1">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: COLORS[i % COLORS.length] }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </section>
  );
}
