import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  formatRecordedAt,
  formatSeconds,
  handledRatio,
} from "@/lib/calls/format";
import {
  buildSeries,
  estimateCredits,
  niceMax,
  type RunInput,
} from "@/lib/calls/progress";
import LineChart from "./LineChart";

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

const CREDIT_TITLE =
  "AethexAI docs rate: 4,000 credits per voice minute. Website demo calls were free; this is what the call would cost via the API.";

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ script?: string }>;
}) {
  const { script } = await searchParams;
  const supabase = await createClient();
  const { data: scripts } = await supabase
    .from("test_scripts")
    .select("id, name, created_at")
    .order("created_at", { ascending: true });
  const selected = scripts?.find((item) => item.id === script) ?? scripts?.[0];
  if (!selected)
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <Link href="/" className="text-sm text-neutral-500 hover:underline">
          ← Calls
        </Link>
        <h1 className="mt-5 text-2xl font-semibold">Progress</h1>
        <p className="mt-4 text-neutral-500">No test scripts yet.</p>
      </main>
    );

  const { data: calls } = await supabase
    .from("calls")
    .select(
      "id, recorded_at, status, duration_s, test_script_id, agent_versions(version_number, agents(name)), call_metrics(p90_reply_delay_s, interruptions_total, interruptions_handled)",
    )
    .eq("test_script_id", selected.id)
    .order("recorded_at", { ascending: true });
  const runs: RunInput[] = (calls ?? []).map((call) => {
    const version = one(call.agent_versions);
    const metrics = one(call.call_metrics);
    return {
      id: call.id,
      recorded_at: call.recorded_at,
      status: call.status,
      agentName: version?.agents?.name ?? "Agent",
      versionNumber: version?.version_number ?? 0,
      p90: metrics?.p90_reply_delay_s ?? null,
      interruptionsTotal: metrics?.interruptions_total ?? 0,
      interruptionsHandled: metrics?.interruptions_handled ?? 0,
    };
  });
  const series = buildSeries(runs);
  const p90Max = niceMax(
    series.flatMap((item) => item.points.map((point) => point.p90)),
    5,
  );
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:underline">
        ← Calls
      </Link>
      <h1 className="mt-5 text-2xl font-semibold">Progress</h1>
      <p className="mt-2 text-sm text-neutral-500">
        Runs of the same test script over time. Language switches are left out
        (experimental).
      </p>
      <nav
        aria-label="Test scripts"
        className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm"
      >
        {scripts?.map((item) => (
          <Link
            key={item.id}
            href={`/progress?script=${encodeURIComponent(item.id)}`}
            className={
              item.id === selected.id
                ? "font-semibold underline"
                : "text-neutral-600 hover:underline"
            }
          >
            {item.name}
          </Link>
        ))}
      </nav>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <LineChart
          title="p90 reply delay (s), lower is better"
          series={series}
          value={(point) => point.p90}
          max={p90Max}
          unit=" s"
        />
        <LineChart
          title="Interruptions handled (%), higher is better"
          series={series}
          value={(point) => point.handledPct}
          max={100}
          unit="%"
        />
      </div>
      {series.some((item) => item.points.length < 2) && (
        <p className="mt-4 text-sm text-neutral-500">
          Each line needs 2 runs to show a trend; record the same script again.
        </p>
      )}
      <div className="mt-6 overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500 dark:bg-neutral-900">
            <tr>
              <th className="px-4 py-3">Agent · version</th>
              <th className="px-4 py-3">Recorded</th>
              <th className="px-4 py-3">p90 reply</th>
              <th className="px-4 py-3">Interruptions handled</th>
              <th className="px-4 py-3" title={CREDIT_TITLE}>
                Est. credits
              </th>
              <th className="px-4 py-3">Call</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {(calls ?? []).map((call) => {
              const version = one(call.agent_versions);
              const metrics = one(call.call_metrics);
              const credits = estimateCredits(call.duration_s);
              return (
                <tr key={call.id}>
                  <td className="px-4 py-3">
                    {version?.agents?.name ?? "Agent"} · v
                    {version?.version_number}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-neutral-500">
                    {formatRecordedAt(call.recorded_at)}
                  </td>
                  <td className="px-4 py-3">
                    {formatSeconds(metrics?.p90_reply_delay_s ?? null)}
                  </td>
                  <td className="px-4 py-3">
                    {handledRatio(
                      metrics?.interruptions_handled ?? 0,
                      metrics?.interruptions_total ?? 0,
                    )}
                  </td>
                  <td
                    className="px-4 py-3"
                    title={credits === null ? undefined : CREDIT_TITLE}
                  >
                    {credits === null ? "–" : credits.toLocaleString("en-US")}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      className="underline-offset-2 hover:underline"
                      href={`/calls/${call.id}`}
                    >
                      View
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
