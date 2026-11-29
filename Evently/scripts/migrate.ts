import "dotenv/config";
import { createDb } from "../src/db";
import { runMigrations } from "../src/db/migrate";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { db, pool } = createDb(url);
runMigrations(db).then(() => console.log("migrations applied")).finally(() => pool.end());
