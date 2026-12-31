import dotenv from "dotenv";

dotenv.config({ path: ".env.test.local" });

import { assertTestDatabaseUri } from "./test-db-guard";

process.env.MONGODB_URI = assertTestDatabaseUri(process.env.MONGODB_URI_TEST);

import("./seed").catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.name : "unknown");
  process.exit(1);
});
