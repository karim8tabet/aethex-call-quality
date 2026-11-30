import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseUrl } from "./env";

// Service-role client: it BYPASSES row-level security. It exists only for the AethexAI
// webhook, which has no signed-in user. Import it from webhook code only, never from a page
// or a "use client" file, and never prefix the key with NEXT_PUBLIC_.
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("The service-role client must never run in the browser.");
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key)
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY in web/.env.local.");
  return createClient<Database>(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
