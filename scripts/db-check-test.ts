import dotenv from "dotenv";
dotenv.config({ path: ".env.test.local" });

import mongoose from "mongoose";
import { assertTestDatabaseUri } from "./test-db-guard";

async function main() {
  const uri = assertTestDatabaseUri(process.env.MONGODB_URI_TEST);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  console.log(`Connected to test database: ${db.databaseName}`);
  console.log(`Collections (${collections.length}): ${collections.map((c) => c.name).join(", ") || "(none)"}`);

  const adminUsers = await db.collection("adminusers").countDocuments();
  console.log("Admin users:", adminUsers);

  const categories = await db.collection("categories").countDocuments();
  const products = await db.collection("products").countDocuments();
  console.log(`categories=${categories} products=${products}`);

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Test DB check failed:", error instanceof Error ? error.name : "unknown");
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
