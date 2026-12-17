import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  var __pgClient: ReturnType<typeof postgres> | undefined;
}

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL ist nicht gesetzt.");
  }
  return postgres(url, poolOptions(url, Boolean(process.env.VERCEL)));
}

/** Supabase's transaction pooler (Supavisor) listens on port 6543. */
export function isTransactionPooler(url: string): boolean {
  try {
    return new URL(url).port === "6543";
  } catch {
    return false;
  }
}

/**
 * Connection options. prepare: false keeps compatibility with transaction poolers.
 * Supavisor hangs on pipelined queries in transaction mode (postgres.js README,
 * "Supavisor before 2.10"): a page running several queries at once never got its
 * answers. max_pipeline: 1 sends one query at a time per connection there, and
 * query_timeout makes a pooler that stops answering fail fast instead of holding
 * the function until the platform kills it.
 */
export function poolOptions(url: string, serverless: boolean) {
  const pooler = isTransactionPooler(url);
  return {
    prepare: false,
    max: serverless ? 1 : 10,
    ...(pooler ? { max_pipeline: 1 } : {}),
    ...(serverless || pooler ? { query_timeout: 30 } : {}),
  } satisfies postgres.Options<Record<string, postgres.PostgresType>>;
}

function getClient() {
  if (!globalThis.__pgClient) {
    globalThis.__pgClient = createClient();
  }
  return globalThis.__pgClient;
}

type DB = ReturnType<typeof drizzle<typeof schema>>;
let _db: DB | undefined;

/** Lazily created Drizzle instance (avoids connecting during build). */
export function getDb(): DB {
  if (!_db) {
    _db = drizzle(getClient(), { schema, casing: "snake_case" });
  }
  return _db;
}

export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
