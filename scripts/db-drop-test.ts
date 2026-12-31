import dotenv from "dotenv";
dotenv.config({ path: ".env.test.local" });

import mongoose from "mongoose";
import { assertTestDatabaseUri } from "./test-db-guard";

async function main() {
  const uri = assertTestDatabaseUri(process.env.MONGODB_URI_TEST);

  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
  const db = conn.connection.db;
  const collections = await db.listCollections().toArray();
  for (const collection of collections) {
    await db.collection(collection.name).deleteMany({});
  }
  console.log(`Dropped all collections in test database: ${db.databaseName}`);
  await conn.disconnect();
}

main().catch(async (error) => {
  console.error("Test DB drop failed:", error instanceof Error ? error.name : "unknown");
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
