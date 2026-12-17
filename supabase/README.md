# Supabase database workflow

Repository migrations are authoritative for reconstruction and deployment. `schema/canonical-public-schema.sql` is a generated schema-only reference, not a bootstrap mechanism.

## Local isolation

Docker Desktop, Node.js/npm, and Supabase CLI are required for the isolated local stack. Daily `npm run dev` can use hosted Development without the local stack. The Vercel deployment uses hosted Supabase.

```powershell
npm run db:start
npm run db:reset
npm run db:verify
```

`npm run db:verify:replay` performs a clean replay and catalog verification. `config.toml` contains no remote ref or secret. Supabase Auth is disabled because the application owns its session model. Seed execution is disabled, so replay contains no Production business rows.

Check the active project and isolate reset/replay from any database you need to retain. After local tests, run `npx supabase@2.117.0 stop` from the matching project directory. The normal stop preserves local data, while `--no-backup` is destructive. Use explicit project labels to distinguish replay instances from the shared local QA stack. [Supabase local CLI workflow](https://supabase.com/docs/guides/local-development/cli/getting-started)

## Shared Development

The hosted Development project is isolated from Production and has been
bootstrapped from the repository migration chain. The intended path is local
Supabase -> isolated Development Supabase -> reviewed Production promotion.
Collaborators receive Development-only values and never Production
credentials.

## Production safety

Production is maintainer-controlled. Never run `supabase db reset --linked`. Before a remote push, verify the project reference, compare the recorded migration versions, then run a dry run with an existing approved database connection. Older linked CLI commands can provision or rotate a temporary PostgreSQL login role, including during preflight. For catalog checks, use the Management API's [read-only endpoint](https://supabase.com/docs/reference/api/v1-read-only-query) with a project-scoped management identity. For an approved migration dry run, use an explicit connection and a reviewed CLI version. Applying migrations and reconciling history require separate review.

### Offline backup and recovery

Use the approved maintainer workstation, an encrypted directory outside this repository and a secure credential store. Record the project ref, UTC start/end, application version, migration range, backup tool versions, file sizes and integrity hashes in a private manifest. Use a trusted PostgreSQL client compatible with the hosted major version and verify its TLS settings. Keep database passwords in a protected PostgreSQL password file or approved credential mechanism, outside shell history and command arguments.

1. Follow the [Supabase CLI backup guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) for role, schema and data exports. Verify coverage of required schemas in the output. The application uses `public.users`, `public.user_profiles`, `public.auth_credentials` and application sessions. Include the migration ledger and necessary extensions, constraints, policies, grants and functions. If using a direct connection, record which roles the backup identity can read. Managed objects without sufficient privileges require an explicit recovery path. Handle session data as credentials and set a deliberate session revocation policy when restoring.
2. Enumerate every bucket and object through the authorized [Storage S3 interface](https://supabase.com/docs/guides/storage/s3/authentication) or Storage API. Page the listing, preserve bucket/key/content type, and save each object to the encrypted destination. Record lengths and SHA-256 hashes. Record bucket settings and policies with the database/configuration backup. A PostgreSQL dump contains Storage metadata. The Storage copy contains the media bytes. Database and object downloads have separate consistency boundaries. Use an approved quiet window for the tested recovery point and reconcile the final referenced-object inventory against the copy.
3. Restore into a fresh, explicitly isolated and approved target. Recreate managed services and required app roles/schema first using the provider instructions. Restore the application data, migration ledger and reviewed policies. Upload objects through the Storage API and verify referenced objects, MIME types and hashes. Use the official managed-schema restoration procedure for Auth or Storage when applicable. Verify critical counts and constraints, RLS and grants, the sign-in path with an authorized test account, public and admin operations and the application version supported by the restored schema. Keep email and webhook delivery disabled for recovery tests.
4. Record measured restore duration, recovered point and inaccessible objects. On launch failure, the application may roll back independently only to a version compatible with the deployed schema. A database restore affects later writes. Preserve a copy of the failed state and decide what can be reconciled before restoring or correcting a live database.

The local QA report records the synthetic database archive rehearsal and the `IND-storage-restore` rehearsal for disk-backed copies of synthetic avatar and rich-content objects. Keep local evidence outside Git. Record hosted backup creation and hosted restore verification separately from these rehearsals.

### API key rotation

Treat both potentially exposed project keys as urgent and track them separately by project ref and key identifier. Inventory server-only variables in Local/Shared DEV, branch-scoped Preview and Production, managed jobs and any integrations before revocation. `NEXT_PUBLIC_SUPABASE_URL` is an origin. A publishable key is a Data API key for lower-trust clients. A server secret uses the service role. Management credentials and PostgreSQL credentials belong to separate access paths. [Supabase API keys](https://supabase.com/docs/guides/api/api-keys) · [Management API authentication](https://supabase.com/docs/reference/api/introduction)

An authorized maintainer creates a replacement server key in each project's API Keys page, saves it in the correct environment's secret store, then validates the newly built deployment in that environment before disabling its exposed key. Check public reads, login, an authorized administration workflow, Storage and affected integrations. Keep the previous deployment compatible with a valid credential or be prepared to rebuild the previous commit with the replacement. Review available audit/API logs and document only time ranges, actor references and counts. After revocation, verify the key status in the Dashboard and validate the new deployment again. For a legacy `service_role` JWT, follow Supabase's migration and deactivation guide for the legacy signing secret after checking other legacy token consumers. The project's published JWKS describes public signing keys and has no server-key privileges.

## Verification and environment

`verification/verify-reproducible-schema.sql` checks required objects, register-key RLS/policy/RPC ACL invariants, Storage buckets, and the final migration version through PostgreSQL catalogs. CI repeats a clean local replay without Production secrets.

Use `.env.example` for variable names. Local and Development values must target their own environment. Use separate non-Production Turnstile/email credentials or leave optional integrations disabled. Never copy Production secrets to collaborator or Preview environments.

## Development Admin bootstrap

The bootstrap tool is maintainer-only and exists solely to establish the first
Admin in a new Shared Development environment, or to recover Development when
no usable Admin remains to provision Officers. It is not ordinary collaborator
onboarding and must never be used for Production provisioning. Once one
Development Admin is available, that Admin grants subsequent Development Admin
access through the normal `/admin/officers` workflow.

The command accepts only the hosted Development project
`mrsyfssstigartmhofuz`. It explicitly rejects Production, localhost, unknown
projects, malformed URLs, and execution without `--confirm-development`. It is
not an authorization bypass: the resulting account still needs a normal
Session, an open verified User, and historical Officer status. Subsequent Admin
authorization uses exactly the same historical-Officer rule.

1. Configure Development-only `.env.local` values.
2. Start the website and register the account normally at `/register`.
3. Review the account and requested synthetic Academic Year values.
4. Inspect the exact plan without writes. Invoke the Node CLI directly because
   npm's Windows PowerShell shim does not reliably forward named flags after
   `--`:

   ```powershell
   node scripts/bootstrap-development-admin.mjs --email admin@example.test --year 115 --start 2026-08-01 --end 2027-07-31 --title "Development Officer" --confirm-development --dry-run
   ```

5. After review, omit `--dry-run` to apply the same request.
6. Log in normally; the normal login flow creates the Session.

The command never creates Users, credentials, profiles, Sessions, Memberships,
or register keys. Verification uses the existing issue/consume RPC pair,
Academic Year creation follows the existing service/repository contract, and
Officer creation uses `create_officer_position`. Never use this tool against
Production.

## Development QA fixture

The versioned QA fixture is a small, synthetic dataset for Shared Development
and Preview testing. It is not a Production clone, demo database, migration, or
general-purpose seeder. It preserves the existing bootstrap Admin and creates
no synthetic Sessions or register keys. All fixture identities use the reserved
`example.test` domain, images remain null, and no Production content or Storage
objects are copied. The one closed-account tombstone uses the canonical
`closed-<uuid>@account.invalid` identity required by the database constraint.
Transient verification-token timestamps and database-managed `created_at`
values use execution time; all QA lifecycle dates come from the explicit
reference date.

The command accepts only the exact hosted Development project and requires an
explicit reference date and `--confirm-development`. Inspect the complete,
read-only plan first:

```powershell
node scripts/development-qa-fixture.mjs --reference-date 2026-09-19 --confirm-development --dry-run
```

After the aggregate plan is reviewed, run the same command without
`--dry-run`. Repeating an identical fixture version reuses exact rows; a
fixture-owned identity with unexpected content fails closed. The tool never
truncates or resets Development data.
