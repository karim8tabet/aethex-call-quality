"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { recordingPath, uploadSchema } from "@/lib/validation/upload";

export type AgentVersionOption = { id: string; orgId: string; label: string };
export type TestScriptOption = { id: string; name: string };

export function UploadForm({
  versions,
  scripts,
}: {
  versions: AgentVersionOption[];
  scripts: TestScriptOption[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);

    const parsed = uploadSchema.safeParse({
      agentVersionId: form.get("agentVersionId"),
      testScriptId: form.get("testScriptId") || null,
      recordedAt: form.get("recordedAt"),
      caller: form.get("caller"),
      agent: form.get("agent"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    const input = parsed.data;
    const version = versions.find((option) => option.id === input.agentVersionId);
    if (!version) {
      setError("Pick an agent.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    // We choose the call id up front so the files and the database row share it.
    const callId = crypto.randomUUID();
    const callerPath = recordingPath(version.orgId, callId, "caller");
    const agentPath = recordingPath(version.orgId, callId, "agent");

    // Files go straight from the browser to Storage (Vercel limits request bodies to 4.5 MB).
    // Storage's row-level security checks the user can write to this org's folder.
    for (const [path, file] of [
      [callerPath, input.caller],
      [agentPath, input.agent],
    ] as const) {
      setStatus(`Uploading ${file.name}…`);
      const { error: uploadError } = await supabase.storage
        .from("recordings")
        .upload(path, file, { contentType: "audio/wav" });
      if (uploadError) {
        setError(`Upload failed: ${uploadError.message}`);
        setBusy(false);
        return;
      }
    }

    // Insert the row last: the analyzer only ever sees calls whose audio is complete.
    setStatus("Saving call…");
    const { error: insertError } = await supabase.from("calls").insert({
      id: callId,
      org_id: version.orgId,
      agent_version_id: input.agentVersionId,
      test_script_id: input.testScriptId,
      recorded_at: input.recordedAt.toISOString(),
      caller_audio_path: callerPath,
      agent_audio_path: agentPath,
    });
    if (insertError) {
      setError(`Saving the call failed: ${insertError.message}`);
      setBusy(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        Agent
        <select name="agentVersionId" required className="input">
          {versions.map((version) => (
            <option key={version.id} value={version.id}>
              {version.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Test script
        <select name="testScriptId" className="input" defaultValue="">
          <option value="">None (free-form call)</option>
          {scripts.map((script) => (
            <option key={script.id} value={script.id}>
              {script.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Recorded at
        <input name="recordedAt" type="datetime-local" required className="input" />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Caller track (your mic) · caller.wav
        <input name="caller" type="file" accept=".wav,audio/wav" required className="input" />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Agent track · agent.wav
        <input name="agent" type="file" accept=".wav,audio/wav" required className="input" />
      </label>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {busy && status && <p className="text-sm text-neutral-500">{status}</p>}

      <button type="submit" disabled={busy} className="btn-primary">
        {busy ? "Uploading…" : "Upload call"}
      </button>
    </form>
  );
}
