import "dotenv/config";
import os from "node:os";
import path from "node:path";
// Tests must NEVER touch the dev database.
if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL (a disposable database) to run tests");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = "https://events.test";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "evently-test-uploads");
