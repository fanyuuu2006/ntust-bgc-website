import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from "../env";
import { assertSupabaseDeploymentOrigin } from "./deployment-origin";
import { createSupabaseFetch } from "./fetch";

assertSupabaseDeploymentOrigin(process.env.VERCEL_ENV, SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_URL);

export const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  global: { fetch: createSupabaseFetch() },
});
