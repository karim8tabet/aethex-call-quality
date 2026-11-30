import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabaseAnonKey, supabaseUrl } from "./env";

// Supabase client for the browser (used for uploads, which go straight to Storage).
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
