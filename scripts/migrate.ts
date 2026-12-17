/**
 * Applies pending SQL migrations from ./drizzle.
 * Usage: npm run db:migrate  (reads DATABASE_URL from the environment / .env*)
 * On Supabase it also keeps every public table closed to the Data API (see docs/DEPLOYMENT.md).
 */
import { loadEnvConfig } from "@next/env";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

loadEnvConfig(process.cwd());

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    console.log("Migrations applied.");
    // Supabase exposes the public schema through its Data API (roles anon/authenticated).
    // The app connects as the table owner, so RLS without policies only locks out that API.
    const [{ locked }] = await client<{ locked: number }[]>`
      with supabase as (select 1 from pg_roles where rolname = 'anon'),
      open as (
        select tablename from pg_tables
        where schemaname = 'public' and not rowsecurity and exists (select 1 from supabase)
      )
      select count(*)::int as locked from open`;
    if (locked > 0) {
      await client.unsafe(`
        do $$ declare t record; begin
          for t in select tablename from pg_tables where schemaname = 'public' and not rowsecurity loop
            execute format('alter table public.%I enable row level security', t.tablename);
          end loop;
        end $$;
        revoke all on all tables in schema public from anon, authenticated;
        revoke all on all sequences in schema public from anon, authenticated;`);
      console.log(`Row level security enabled on ${locked} new table(s).`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
