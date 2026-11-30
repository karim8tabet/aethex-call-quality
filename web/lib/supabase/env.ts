// The URL and anon key are public by design: row-level security in the database decides
// what each signed-in user can see. Secret keys never get a NEXT_PUBLIC_ prefix.
export const supabaseUrl = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);
export const supabaseAnonKey = requireEnv(
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

// Next.js only inlines NEXT_PUBLIC_ variables written out in full, so each value is passed in
// rather than looked up by name here.
function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing ${name}. Copy web/.env.example to web/.env.local and fill it in.`);
  }
  return value;
}
