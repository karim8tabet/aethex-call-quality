import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./login/actions";
import {
  formatRecordedAt,
  formatSeconds,
  handledRatio,
} from "@/lib/calls/format";
import { countIssues, ISSUE_LABELS, type IssueKind } from "@/lib/calls/issues";
import { estimateCredits } from "@/lib/calls/progress";

const CREDIT_TITLE =
  "AethexAI docs rate: 4,000 credits per voice minute. Website demo calls were free; this is what the call would cost via the API.";

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

const issueKinds: IssueKind[] = [
  "slow_reply",
  "no_reply",
  "ignored_interruption",
];

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: calls, error } = await supabase
    .from("calls")
    .select(
      "id, recorded_at, duration_s, status, error, is_demo, agent_versions(version_number, agents(name)), call_metrics(*), call_events(ok, details)",
    )
    // Only issue events are needed for the badges; this filters the embedded rows, not the calls.
    .eq("call_events.ok", false)
    .order("recorded_at", { ascending: false });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Calls</h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-neutral-500 sm:inline">
            {user?.email}
          </span>
          <Link href="/progress" className="btn-secondary">
            Progress
          </Link>
          <Link href="/upload" className="btn-primary">
            Upload call
          </Link>
          <form action={signOut}>
            <button className="btn-secondary">Sign out</button>
          </form>
        </div>
      </header>
      {error && (
        <p role="alert" className="mt-6 text-sm text-red-700">
          Couldn&apos;t load calls: {error.message}
        </p>
      )}
      <div className="mt-6 overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500 dark:bg-neutral-900">
            <tr>
              <th className="px-4 py-3">Agent</th>
              <th className="px-4 py-3">Recorded</th>
              <th className="px-4 py-3">Avg reply</th>
              <th className="px-4 py-3">p90 reply</th>
              <th className="px-4 py-3">Interruptions handled</th>
              <th className="px-4 py-3" title={CREDIT_TITLE}>
                Est. credits
              </th>
              <th className="px-4 py-3">Issues</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {(calls ?? []).map((call) => {
              const metrics = one(call.call_metrics);
              const counts = countIssues(call.call_events ?? []);
              return (
                <tr key={call.id}>
                  <td className="px-4 py-3">
                    <Link
                      className="font-medium underline-offset-2 hover:underline"
                      href={`/calls/${call.id}`}
                    >
                      {call.agent_versions?.agents?.name ?? "Agent"} · v
                      {call.agent_versions?.version_number}
                    </Link>
                    {call.is_demo && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                        demo data
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-neutral-500">
                    {formatRecordedAt(call.recorded_at)}
                  </td>
                  {call.status !== "analyzed" ? (
                    <td colSpan={5} className="px-4 py-3 text-neutral-500">
                      <span
                        title={
                          call.status === "failed"
                            ? (call.error ?? undefined)
                            : undefined
                        }
                      >
                        {call.status}
                      </span>
                    </td>
                  ) : (
                    <>
                      <td className="px-4 py-3">
                        {formatSeconds(metrics?.avg_reply_delay_s ?? null)}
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
                        title={
                          estimateCredits(call.duration_s) === null
                            ? undefined
                            : CREDIT_TITLE
                        }
                      >
                        {estimateCredits(call.duration_s)?.toLocaleString(
                          "en-US",
                        ) ?? "–"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {issueKinds
                            .filter((kind) => counts[kind] > 0)
                            .map((kind) => (
                              <span
                                key={kind}
                                className={`rounded px-1.5 py-0.5 text-xs ${kind === "ignored_interruption" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}`}
                              >
                                {counts[kind]} {ISSUE_LABELS[kind]}
                              </span>
                            ))}
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
            {calls?.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-3 text-neutral-500">
                  No calls yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
