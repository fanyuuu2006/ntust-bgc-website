import assert from "node:assert/strict";
import test from "node:test";
import { assertSupabaseDeploymentOrigin } from "../src/libs/supabase/deployment-origin.ts";

const development = "https://mrsyfssstigartmhofuz.supabase.co";
const production = "https://gcydchpuckbmctcjpokz.supabase.co";

test("Vercel Preview and Production require both Supabase URLs to match their assigned project", () => {
  assert.doesNotThrow(() => assertSupabaseDeploymentOrigin("preview", development, `${development}/`));
  assert.doesNotThrow(() => assertSupabaseDeploymentOrigin("production", production, production));
  assert.throws(() => assertSupabaseDeploymentOrigin("preview", production, production), /Vercel preview/);
  assert.throws(() => assertSupabaseDeploymentOrigin("preview", development, production), /Vercel preview/);
  assert.throws(() => assertSupabaseDeploymentOrigin("production", development, production), /Vercel production/);
  assert.throws(() => assertSupabaseDeploymentOrigin("production", production, undefined), /Vercel production/);
});

test("the Vercel deployment guard leaves local and isolated QA origins available", () => {
  const local = "http://127.0.0.1:55421";
  assert.doesNotThrow(() => assertSupabaseDeploymentOrigin(undefined, local, local));
  assert.doesNotThrow(() => assertSupabaseDeploymentOrigin("development", development, development));
});
