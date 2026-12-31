/**
 * Shared guard for ad-hoc test scripts. They must only ever talk to the test
 * database, never the production database referenced by .env.local.
 */
export function assertTestDatabaseUri(uri: string | undefined): string {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run test scripts in production.");
  }
  if (!uri) {
    throw new Error("MONGODB_URI_TEST is missing from .env.test.local");
  }
  const dbName = (uri.match(/\/([^/?]+)(\?|$)/)?.[1] ?? "").split("/").pop() ?? "";
  if (!dbName) {
    throw new Error("MONGODB_URI_TEST must include an explicit test database name.");
  }
  if (dbName === "solar_store" || dbName === "homesolar") {
    throw new Error("Refusing to run against the production database: MONGODB_URI_TEST points at solar_store");
  }
  return uri;
}
