import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./login/actions";

// Minimal calls list so uploads and analysis status are visible. The real dashboard is M4.
export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: calls, error } = await supabase
    .from("calls")
    .select("id, recorded_at, status, error, is_demo, agent_versions(version_number, agents(name))")
    .order("recorded_at", { ascending: false });

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Calls</h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-neutral-500 sm:inline">{user?.email}</span>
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

      <ul className="mt-6 divide-y divide-neutral-200 dark:divide-neutral-800">
        {(calls ?? []).map((call) => (
          <li key={call.id} className="flex items-center justify-between gap-4 py-3 text-sm">
            <span>
              {call.agent_versions?.agents?.name ?? "Agent"} · v
              {call.agent_versions?.version_number}
              {call.is_demo && (
                <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-800">
                  demo data
                </span>
              )}
            </span>
            <span className="text-neutral-500">
              {new Date(call.recorded_at).toLocaleString()}
            </span>
            <span title={call.error ?? undefined}>{call.status}</span>
          </li>
        ))}
        {calls?.length === 0 && <li className="py-3 text-sm text-neutral-500">No calls yet.</li>}
      </ul>
    </main>
  );
}
