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
  // prepare: false keeps compatibility with transaction poolers (Supabase/pgbouncer)
  return postgres(url, { prepare: false, max: process.env.VERCEL ? 1 : 10 });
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
