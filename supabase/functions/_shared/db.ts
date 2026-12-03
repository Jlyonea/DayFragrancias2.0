/** Supabase client with the service role key (the tables have RLS on and no policies, so only this key reaches them). */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./http.ts";

let client: SupabaseClient | null = null;

export function getDb(): SupabaseClient {
  client ??= createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

/** Throws when a query failed, with the action in the log. */
export function check<T>(result: { data: T; error: { message: string; code?: string } | null }, action: string): T {
  if (result.error) {
	throw new DbError(action, result.error.message, result.error.code);
  }

  return result.data;
}

export class DbError extends Error {
  constructor(readonly action: string, detail: string, readonly code?: string) {
	super(`Falha no banco ao ${action}: ${detail}`);
  }
}
