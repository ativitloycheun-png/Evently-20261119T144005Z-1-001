import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { DB } from ".";

export async function runMigrations(db: DB) {
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
}
