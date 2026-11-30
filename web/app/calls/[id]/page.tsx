import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  formatRecordedAt,
  formatSeconds,
  formatTime,
  handledRatio,
} from "@/lib/calls/format";
import { mergeTranscript } from "@/lib/calls/transcript";
import { estimateCredits } from "@/lib/calls/progress";
import CallPlayer from "./CallPlayer";
import FixProposals from "./FixProposals";

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function CallPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: call } = await supabase
    .from("calls")
    .select(
      "id, recorded_at, duration_s, status, error, is_demo, caller_audio_path, agent_audio_path, agent_versions(version_number, agents(name)), call_metrics(*)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!call) notFound();
  const [{ data: segments }, { data: events }] = await Promise.all([
    supabase
      .from("speech_segments")
      .select("id, speaker, start_s, end_s, text, language")
      .eq("call_id", id)
      .order("start_s"),
    supabase
      .from("call_events")
      .select("id, type, at_s, value_s, ok, details")
      .eq("call_id", id)
      .order("at_s"),
  ]);
  const metrics = one(call.call_metrics);
  const duration = call.duration_s ?? 0;
  const credits = estimateCredits(call.duration_s);
  const callerSigned = call.caller_audio_path
    ? await supabase.storage
        .from("recordings")
        .createSignedUrl(call.caller_audio_path, 3600)
    : null;
  const agentSigned = call.agent_audio_path
    ? await supabase.storage
        .from("recordings")
        .createSignedUrl(call.agent_audio_path, 3600)
    : null;
  const callerUrl =
    callerSigned && !callerSigned.error ? callerSigned.data.signedUrl : null;
  const agentUrl =
    agentSigned && !agentSigned.error ? agentSigned.data.signedUrl : null;
  const transcript = mergeTranscript(segments ?? []);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:underline">
        ← Calls
      </Link>
      <header className="mt-5">
        <h1 className="text-2xl font-semibold">
          {call.agent_versions?.agents?.name ?? "Agent"} · v
          {call.agent_versions?.version_number}
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          {formatRecordedAt(call.recorded_at)} · {formatTime(duration)}
          {credits !== null && (
            <span title="AethexAI docs rate: 4,000 credits per voice minute. Website demo calls were free; this is what the call would cost via the API.">
              {` · est. ${credits.toLocaleString("en-US")} credits`}
            </span>
          )}
          {call.is_demo && (
            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
              demo data
            </span>
          )}
        </p>
      </header>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          title="Avg reply"
          value={formatSeconds(metrics?.avg_reply_delay_s ?? null)}
        />
        <Metric
          title="p90 reply"
          value={formatSeconds(metrics?.p90_reply_delay_s ?? null)}
        />
        <Metric
          title="Interruptions handled"
          value={handledRatio(
            metrics?.interruptions_handled ?? 0,
            metrics?.interruptions_total ?? 0,
          )}
        />
        <Metric
          title="Language switches followed"
          value={handledRatio(
            metrics?.language_switches_followed ?? 0,
            metrics?.language_switches_total ?? 0,
          )}
          experimental
        />
      </div>
      <FixProposals callId={call.id} canSuggest={call.status === "analyzed"} />
      <CallPlayer
        callerUrl={callerUrl}
        agentUrl={agentUrl}
        duration={duration}
        segments={segments ?? []}
        events={events ?? []}
      />
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Transcript</h2>
        <ol className="mt-3 divide-y divide-neutral-200 dark:divide-neutral-800">
          {transcript.map((segment) => (
            <li
              key={segment.id}
              className="flex flex-wrap items-baseline gap-x-2 py-2 text-sm"
            >
              <span className="shrink-0 text-neutral-500">
                {formatTime(segment.start_s)}
              </span>
              <span className="shrink-0 font-medium">
                {segment.speaker === "caller" ? "Caller" : "Agent"}
              </span>
              <span>{segment.text}</span>
              {segment.language && (
                <span
                  title="experimental: language detection is unreliable for accented speech"
                  className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-500 dark:bg-neutral-800"
                >
                  {segment.language}
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}

function Metric({
  title,
  value,
  experimental = false,
}: {
  title: string;
  value: string;
  experimental?: boolean;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <p className="text-sm text-neutral-500">
        {title}
        {experimental && <span className="ml-1 text-xs">experimental</span>}
      </p>
      <p className="mt-2 text-xl font-semibold">{value}</p>
    </div>
  );
}
