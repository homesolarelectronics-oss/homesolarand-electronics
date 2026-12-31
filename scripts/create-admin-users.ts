/**
 * Creates the staff logins: the developer account (structural/technical work),
 * the shopkeeper account (products, stock, orders, customers), the inventory
 * account (product photo portal only — inventory read/write) and the price
 * entry account (price and quantity grid only).
 * Safe to run again — it only creates accounts that do not exist yet and
 * resets the password of an existing account only when --reset is passed.
 *
 * Staff passwords are read from the environment (.env.local is git-ignored, so
 * no password is baked into the repository). When a variable is missing the
 * script refuses to run rather than generating or printing credentials.
 *
 * Usage:
 *   npx tsx scripts/create-admin-users.ts            # create missing accounts
 *   npx tsx scripts/create-admin-users.ts --reset    # also reset their passwords
 */
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { AdminUser } from "../src/models/AdminUser";
import type { AdminRole } from "../src/lib/admin/permissions";

dotenv.config({ path: ".env.local" });

/** Environment variable holding each account's password. */
const PASSWORD_ENV: Record<string, string> = {
  developer: "ADMIN_DEVELOPER_PASSWORD",
  shop_admin: "ADMIN_SHOP_PASSWORD",
  photographer: "ADMIN_INVENTORY_PASSWORD",
  price_entry: "ADMIN_PRICE_ENTRY_PASSWORD",
};

const MIN_PASSWORD_LENGTH = 8;

/**
 * The account's password always comes from the environment. Passwords are
 * never generated or printed, so they cannot leak into terminal or CI logs.
 */
function passwordFor(role: string): string {
  const envVar = PASSWORD_ENV[role];
  const fromEnv = envVar ? process.env[envVar]?.trim() : undefined;
  if (!fromEnv || fromEnv.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `${envVar ?? "Password env var"} must be set to a strong password (${MIN_PASSWORD_LENGTH}+ characters) in .env.local before running this script.`,
    );
  }
  return fromEnv;
}

const ACCOUNTS: Array<{ name: string; email: string; role: AdminRole; envVar: string }> = [
  { name: "Developer", email: "developer@solarhome.com", role: "developer", envVar: "ADMIN_DEVELOPER_PASSWORD" },
  { name: "Shop Admin", email: "shop@solarhome.com", role: "shop_admin", envVar: "ADMIN_SHOP_PASSWORD" },
  { name: "Inventory", email: "inventory@solarhome.com", role: "photographer", envVar: "ADMIN_INVENTORY_PASSWORD" },
  {
    name: "Price & Quantity Entry",
    email: "price@solarhome.com",
    role: "price_entry",
    envVar: "ADMIN_PRICE_ENTRY_PASSWORD",
  },
];

const reset = process.argv.includes("--reset");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  for (const account of ACCOUNTS) {
    const existing = await AdminUser.findOne({ email: account.email });
    if (!existing) {
      const password = passwordFor(account.role);
      await AdminUser.create({
        name: account.name,
        email: account.email,
        role: account.role,
        passwordHash: await bcrypt.hash(password, 12),
        active: true,
        forcePasswordChange: false,
        sessionVersion: 1,
      });
      console.log(`Created ${account.role} account: ${account.email}`);
      continue;
    }

    if (reset) {
      const password = passwordFor(account.role);
      existing.role = account.role;
      existing.active = true;
      existing.forcePasswordChange = false;
      existing.passwordHash = await bcrypt.hash(password, 12);
      // Drop any live sessions so the new password takes effect immediately.
      existing.sessionVersion += 1;
      await existing.save();
      console.log(`Reset ${account.role} account: ${account.email}`);
      continue;
    }

    console.log(`Already exists (${existing.role}): ${account.email}`);
  }

  const roles = await AdminUser.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]);
  console.log(
    "Admin accounts by role:",
    roles.map((row) => `${row._id}=${row.count}`).join(", ") || "(none)",
  );

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Failed:", error instanceof Error ? error.name : "unknown");
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});