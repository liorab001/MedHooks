// Executes behavioral privacy tests only against a disposable local Supabase stack.
// The workflow starts this stack from the current checked-in migrations and supplies
// no production credentials. Refuse every non-local database or API endpoint.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";

const execFileAsync = promisify(execFile);
const dbUrl = process.env.PRIVACY_TEST_DB_URL || "";
const apiUrl = process.env.PRIVACY_TEST_API_URL || "";

function assertLocalOnly(urlString, label) {
  const parsed = new URL(urlString);
  if (!["127.0.0.1", "localhost"].includes(parsed.hostname)) {
    throw new Error(`Refusing privacy integration: ${label} must target localhost.`);
  }
}

if (!dbUrl || !apiUrl) {
  throw new Error("Missing local privacy integration endpoints.");
}
assertLocalOnly(dbUrl, "PRIVACY_TEST_DB_URL");
assertLocalOnly(apiUrl, "PRIVACY_TEST_API_URL");

await execFileAsync(
  "psql",
  [dbUrl, "-v", "ON_ERROR_STOP=1", "-q", "-f", resolve("scripts/privacy-postgres-integration.sql")],
  { maxBuffer: 8 * 1024 * 1024 },
);
console.log("PostgreSQL privacy integration passed: actual grants/RLS, exact recovery scope, report linkage, resolution erasure, and retention cleanup. All synthetic writes rolled back.");
