import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;
/** Either the root db or a transaction handle — both expose the same query API. */
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export type Executor = DB | Tx;

const g = globalThis as unknown as { __pool?: Pool; __db?: DB };

export function createDb(connectionString: string): { db: DB; pool: Pool } {
  const pool = new Pool({ connectionString, max: 10 });
  return { db: drizzle(pool, { schema }), pool };
}

/** Lazy singleton; never touches the network at import time (keeps `next build` DB-free). */
export function getDb(): DB {
  if (!g.__db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
    const { db, pool } = createDb(url);
    g.__pool = pool;
    g.__db = db;
  }
  return g.__db;
}
export { schema };
