# Warehouse

Units, parts, purchasing and repair orders for Chicago Terminal. Replaces Fleetrock and talks to ShopOS through an API.

Built so far (stage 1): sign-in and invites, roles, units, and the unit import from Fleetrock.

## Run it locally

Needs Node 24, pnpm, Docker and the Supabase CLI.

```bash
pnpm install
supabase start              # ports 56321-56324, so it can run next to ShopOS
cp .env.example .env.local  # fill in the keys printed by `supabase status`
pnpm dev
```

`supabase start` loads `supabase/seed.sql` into a new database: one account per role, `admin@warehouse.test`, `parts@warehouse.test` and so on, password `warehouse-local`. Emails sent locally appear at http://127.0.0.1:56324.

## Commands

| Command | What it does |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | code checks |
| `pnpm test:db` | tests the access rules in the local database |
| `pnpm db:types` | regenerates `src/types/database.ts` after a migration |
| `pnpm admin:create name@example.com "Full Name"` | invites the first admin |
| `pnpm import:units --dry-run` | compares units with Fleetrock, writes nothing |
| `pnpm import:units` | imports units; safe to repeat |

The scripts use the database in `.env.local`. Check `SUPABASE_URL` before running them.

## Where things go

- `src/app/(dashboard)/<module>`: pages. No business rules.
- `src/server/<module>`: business rules, used by the pages and later by the ShopOS API.
- `supabase/migrations`: schema and access rules (RLS). `supabase/tests`: tests for them.
- `scripts/import`: Fleetrock import, run by hand.

## Rules worth knowing

- Access is enforced in the database. Every new table needs RLS policies and explicit grants, and a check in `supabase/tests`.
- `createClient()` acts as the signed-in user. `createAdminClient()` bypasses RLS: use it only when a user's own session cannot do the job.
- A user can hold several roles. Admins cannot change their own access, so one admin always remains.
- Units are read-only in the app until the switch from Fleetrock, because a new import would overwrite edits.
- Dates are stored in UTC and shown in Chicago time.

## Deploy

`docker build -t warehouse .`, then run it with the three `SUPABASE_*` variables. In the hosted Supabase project:

- turn off "Allow new users to sign up", and keep the email provider on;
- set the Site URL to the app's address and configure SMTP;
- copy the invite and recovery emails from `supabase/templates`: the links must open `/set-password`.
