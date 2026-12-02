import fs from "fs";
import path from "path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

import {
  connectToDatabase,
  pingDatabase,
  initializeDatabaseCollections,
} from "../lib/db/mongoose";
import { ensureAllIndexes, SystemSettingModel } from "../models";

async function main() {
  console.log("1. Pinging MongoDB Atlas...");
  const ping = await pingDatabase();
  if (!ping.ok) {
    console.error("MongoDB ping failed:", ping.error);
    process.exit(1);
  }
  console.log(`   Connected to "${ping.dbName}" in ${ping.latencyMs}ms.`);

  console.log("2. Creating required collections...");
  await initializeDatabaseCollections();

  console.log("3. Syncing indexes across all collections...");
  await ensureAllIndexes();

  console.log("4. Verifying CRUD operations...");
  await connectToDatabase();
  const setting = await SystemSettingModel.findOneAndUpdate(
    { key: "global" },
    { $setOnInsert: { key: "global" } },
    { upsert: true, new: true }
  );
  console.log(`   Verified SystemSetting CRUD (id: ${String(setting._id)}).`);

  console.log("Database initialization complete!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Database initialization failed:", err);
  process.exit(1);
});
