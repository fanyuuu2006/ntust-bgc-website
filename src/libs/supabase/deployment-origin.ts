const HOSTED_SUPABASE_ORIGINS = {
  preview: "https://mrsyfssstigartmhofuz.supabase.co",
  production: "https://gcydchpuckbmctcjpokz.supabase.co",
} as const;

export function assertSupabaseDeploymentOrigin(
  environment: string | undefined,
  serverUrl: string | undefined,
  publicUrl: string | undefined,
): void {
  if (environment !== "preview" && environment !== "production") return;

  const expected = HOSTED_SUPABASE_ORIGINS[environment];
  const acceptable = (value: string | undefined) => value === expected || value === `${expected}/`;
  if (!acceptable(serverUrl) || !acceptable(publicUrl)) {
    throw new Error(`Supabase origin configuration does not match this Vercel ${environment} environment`);
  }
}
