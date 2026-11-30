"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { credentialsSchema } from "@/lib/validation/auth";

// Errors go back in the URL so the login page can show them without client-side state.
function backToLogin(message: string): never {
  redirect(`/login?error=${encodeURIComponent(message)}`);
}

function readCredentials(formData: FormData) {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) backToLogin(parsed.error.issues[0].message);
  return parsed.data;
}

export async function signIn(formData: FormData) {
  const credentials = readCredentials(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) backToLogin(error.message);
  redirect("/");
}

export async function signUp(formData: FormData) {
  const credentials = readCredentials(formData);
  const supabase = await createClient();
  // A new account belongs to no organization, so it sees nothing until an owner adds it.
  const { error } = await supabase.auth.signUp(credentials);
  if (error) backToLogin(error.message);
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
