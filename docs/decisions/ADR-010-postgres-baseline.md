---
id: ADR-010
title: "Postgres Baseline"
record_type: adr
decision_status: APPROVED
date: 2026-12-06
owners:
  - Alejandro Osorno
scope: "Postgres major version, local/hosted parity, privileges, extensions, migration safety and generated types before the local database"
affects:
  - DOC-08
  - DOC-44
  - DOC-49
  - DOC-51
supersedes:
  - "DOC-44 DTA-080 for pg_stat_statements and index_advisor (now part of the baseline, with the reason recorded here)"
---

# ADR-010 — Postgres Baseline

## Context

The baseline chose Supabase/PostgreSQL (DOC-41, DOC-44) but never fixed the Postgres major version. DOC-44 left four items open for DOC-49 and DOC-51:

- the exact Supabase CLI version;
- the generated-types command;
- migration naming automation;
- query observability budgets.

Facts on 2026-12-06:

- Hosted Supabase creates projects on Postgres 17 and does not yet offer Postgres 18. Postgres 18 features such as native `uuidv7()` are therefore unavailable.
- The Supabase CLI requires the local `major_version` to equal the hosted one.
- Since 2026-05-30, new hosted projects no longer expose new `public` tables to the Data API automatically. Supabase recommends revoking default privileges so that every table needs an explicit grant.

The owner chose this baseline on 2026-12-05 (issue #126) and its details on 2026-12-06.

## Decision

1. **Version.** Postgres 17, matching hosted Supabase.
   - The local stack sets `db.major_version: 17` in `supabase/config.jsonc` explicitly, even where it is the CLI default.
   - A database test asserts the running major version.
2. **Upgrades.** We follow Supabase.
   - When Supabase offers a new major on hosted projects, the upgrade is rehearsed on a Supabase branch first.
   - `major_version` changes in the same pull request that adapts the migrations and tests.
   - Production is upgraded only after the rehearsal passes.
3. **CLI.** The Supabase CLI is an exact devDependency (`supabase`, used through `pnpm exec supabase`). It is updated by Dependabot within pnpm's release-age policy. No global binary.
4. **Deny by default.** The first migration runs Supabase's recommended `alter default privileges for role postgres in schema public revoke all on tables, sequences, functions from anon, authenticated, service_role`.
   - It also revokes `execute` on functions from `PUBLIC`, globally (`alter default privileges for role postgres revoke execute on functions from public`). Postgres grants that through a global default that a per-schema revoke cannot remove, so without it `anon` could execute every new function. The global form only affects functions created by `postgres`; Supabase's internals are owned by other roles.
   - Every table then receives only the grants of its approved access path, in the same migration (DOC-44 §76).
   - Every table in an exposed schema has RLS enabled.
   - Default privileges only cover objects created by `postgres`, so the database test also checks the real grants and RLS of every `public` table.
5. **Hosted setting.** When the hosted project is created (V1.2), "Automatically expose new tables" stays off. The dashboard is never the source of truth for schema (DOC-44 §74).
6. **Extensions.** Both are installed in schema `extensions`:
   - `pg_stat_statements` is the source for query observability and latency budgets (DOC-49).
   - `index_advisor` backs the query-plan checks (DOC-44 §94) with index recommendations. It requires `hypopg` (hypothetical indexes; it never creates real ones), installed with it.
   - Both are owned by `supabase_admin`, which grants `execute` to `PUBLIC`; `postgres` cannot revoke a grant it did not make. They are acceptable because every function runs as the caller (`SECURITY INVOKER`), so `anon` only reaches what it can already reach, and `extensions` is not a REST-exposed schema. The database test fails if either becomes `SECURITY DEFINER` or moves out of `extensions`.
   - This amends DTA-080 for these two only. Any other extension still needs a concrete query need and migration review.
7. **Migration safety.**
   - Every migration starts with `set lock_timeout = '5s'; set statement_timeout = '60s';`, so a migration fails fast instead of blocking the database.
   - Constraints added to populated tables use `NOT VALID` and then `VALIDATE CONSTRAINT`, following DOC-44 §77.
   - Indexes on large tables are planned in RUN-02 instead of being created inside a migration transaction.
8. **Naming and types.**
   - Migrations are created with `pnpm exec supabase migration new <intent>` (DOC-44 §75).
   - Generated types come from `pnpm db:types` (`supabase gen types typescript --local`) into `src/lib/server/db/database.types.ts`, a server-only path (DOC-42, DOC-51 §89). The file is never hand-edited.
9. **IDs.** Primary keys use `gen_random_uuid()` (DOC-44 §13, DTA-015). `uuidv7` is reconsidered only after an upgrade to Postgres 18 and only for a large time-ordered index.
10. **Scope split.**
    - This decision ships with the config, the CLI pin, one baseline migration and a pgTAP guard (issue #126).
    - Feature tables, the seed, one-command setup and the CI database stage (`supabase db lint` and `supabase test db` in `quality / standard`) belong to #91.

## Options considered

### Option A — Postgres 17, matching hosted Supabase (chosen)

Local and hosted behave the same, and there is no unsupported version.

### Option B — Postgres 18 locally

It brings `uuidv7()` and `WITHOUT OVERLAPS`, but hosted Supabase cannot run it. Behavior would differ between local and production, which defeats local testing.

### Option C — Leave the version to the CLI default

It needs zero configuration, but a CLI update could change the major version silently.

## Criteria and evidence

- Local/production parity, which the CLI documentation requires.
- Deny-by-default exposure, aligned with Supabase's own direction (changelog #45329).
- DOC-44 already demands explicit grants, RLS and database tests (§7, §76, §91). This ADR makes them enforceable from the first migration.

## Consequences

### Positive

- The version, CLI and privileges are pinned and tested before any feature table exists.
- An exposed table without RLS, or with an unexpected grant, fails a test instead of reaching production.
- Query observability has a defined source.

### Costs / risks

- Every new table needs explicit grants, including for `service_role`.
- Two extensions are present before a runtime query exists.
- The local stack needs Docker and pulls several gigabytes of images.

## Reversibility and migration

- The version follows Supabase upgrades (Decision 2).
- Default privileges can be re-granted by a later migration.
- An extension can be dropped by a migration if it proves unnecessary.

## Security / privacy / accessibility / performance impact

- **Security:** deny by default at the database boundary; RLS mandatory on exposed schemas; lock and statement timeouts on migrations.
- **Performance:** `pg_stat_statements` and `index_advisor` support DOC-49 budgets and DOC-44 §94 plan checks.

## Follow-up

- DOC-44, DOC-49 and DOC-51 cite this ADR for the items they left open.
- #91 adds the CI database stage, the seed and `pnpm setup`.
- The owner turns off "Automatically expose new tables" when creating the hosted project (RUN-02 checklist).
