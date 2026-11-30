import { diffConfig, diffLines } from "@/lib/calls/configDiff";
import { formatRecordedAt } from "@/lib/calls/format";
import { createClient } from "@/lib/supabase/server";
import { rejectProposalAction } from "./actions";
import SuggestFixButton from "./SuggestFixButton";

export default async function FixProposals({
  callId,
  canSuggest,
}: {
  callId: string;
  canSuggest: boolean;
}) {
  const supabase = await createClient();
  const { data: proposals } = await supabase
    .from("fix_proposals")
    .select(
      "id, current_config, proposed_config, rationale, model, status, created_at",
    )
    .contains("call_ids", [callId])
    .order("created_at", { ascending: false });

  return (
    <section className="mt-8 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Suggested fixes</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Suggestions only. They are never applied: the website demo agent
          can&apos;t be edited, and AethexAI has no interruption setting, so
          fixes are prompt or model changes.
        </p>
      </div>
      {canSuggest && <SuggestFixButton callId={callId} />}
      <div className="space-y-4">
        {(proposals ?? []).map((proposal) => {
          const currentConfig = asConfig(proposal.current_config);
          const changes = diffConfig(
            currentConfig,
            asConfig(proposal.proposed_config),
          );
          const unknownDemoConfig = Object.keys(currentConfig).length === 0;
          return (
            <article
              key={proposal.id}
              className={`rounded-lg border border-neutral-200 p-4 dark:border-neutral-800 ${proposal.status === "rejected" ? "opacity-60" : ""}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">
                  Not applied
                </span>
                {proposal.status === "rejected" && (
                  <span className="rounded bg-neutral-200 px-2 py-1 text-xs text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                    Rejected
                  </span>
                )}
                <time className="text-sm text-neutral-500">
                  {formatRecordedAt(proposal.created_at)}
                </time>
                <span className="text-sm text-neutral-500">
                  {proposal.model}
                </span>
              </div>
              <p className="mt-3 text-sm">{proposal.rationale}</p>
              <div className="mt-4 space-y-4">
                {changes.map((change) => {
                  const textChange =
                    (typeof change.before === "string" &&
                      typeof change.after === "string") ||
                    (change.before === undefined &&
                      typeof change.after === "string");
                  return (
                    <div key={change.field}>
                      <h3 className="text-sm font-medium">{change.field}</h3>
                      {textChange ? (
                        <>
                          {change.before === undefined && unknownDemoConfig && (
                            <p className="mt-1 text-xs text-neutral-500">
                              current: unknown (website demo agent)
                            </p>
                          )}
                          <pre className="mt-2 overflow-x-auto rounded bg-neutral-50 p-3 text-xs dark:bg-neutral-950">
                            {diffLines(
                              String(change.before ?? ""),
                              String(change.after ?? ""),
                            ).map((line, index) => (
                              <span
                                key={`${index}-${line.type}`}
                                className={
                                  line.type === "add"
                                    ? "block text-green-700 dark:text-green-400"
                                    : line.type === "remove"
                                      ? "block text-red-700 dark:text-red-400"
                                      : "block"
                                }
                              >
                                {line.type === "add"
                                  ? "+ "
                                  : line.type === "remove"
                                    ? "− "
                                    : "  "}
                                {line.text}
                              </span>
                            ))}
                          </pre>
                        </>
                      ) : (
                        <p className="mt-1 break-words text-sm text-neutral-600 dark:text-neutral-300">
                          {displayValue(change.before)} →{" "}
                          {displayValue(change.after)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {proposal.status === "proposed" && (
                <form action={rejectProposalAction} className="mt-4">
                  <input type="hidden" name="proposalId" value={proposal.id} />
                  <input type="hidden" name="callId" value={callId} />
                  <button type="submit" className="btn-secondary">
                    Reject
                  </button>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function asConfig(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function displayValue(value: unknown): string {
  // undefined = the setting isn't in the stored config (the demo agents' config isn't visible).
  return value === undefined ? "unknown" : JSON.stringify(value);
}
