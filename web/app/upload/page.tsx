import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { UploadForm, type AgentVersionOption, type TestScriptOption } from "./UploadForm";

export default async function UploadPage() {
  const supabase = await createClient();

  // Row-level security already limits these to the user's organizations.
  const [{ data: versions, error: versionsError }, { data: scripts, error: scriptsError }] =
    await Promise.all([
      supabase
        .from("agent_versions")
        .select("id, org_id, version_number, agents(name)")
        .order("created_at", { ascending: false }),
      supabase.from("test_scripts").select("id, name").order("name"),
    ]);

  const loadError = versionsError ?? scriptsError;
  const versionOptions: AgentVersionOption[] = (versions ?? []).map((version) => ({
    id: version.id,
    orgId: version.org_id,
    label: `${version.agents?.name ?? "Agent"} · v${version.version_number}`,
  }));
  const scriptOptions: TestScriptOption[] = scripts ?? [];

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:underline">
        ← Calls
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Upload a test call</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Two tracks from the same recording: your mic (caller) and the agent. The analyzer picks
        the call up and measures reply delay and interruptions.
      </p>

      {loadError ? (
        <p role="alert" className="mt-6 text-sm text-red-700">
          Couldn&apos;t load agents: {loadError.message}
        </p>
      ) : versionOptions.length === 0 ? (
        <p className="mt-6 text-sm">
          You&apos;re not a member of any organization with agents yet. Ask an owner to add you.
        </p>
      ) : (
        <UploadForm versions={versionOptions} scripts={scriptOptions} />
      )}
    </main>
  );
}
