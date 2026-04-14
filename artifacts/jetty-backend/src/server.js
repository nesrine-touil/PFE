import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { initOraclePool } from "./config/oracle.js";

const PORT = process.env.PORT || 4000;

async function start() {
  await connectDB();

  const dbState = mongoose.connection.readyState;
  const stateLabels = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
  console.log(`[MongoDB] Status: ${stateLabels[dbState] || "unknown"} (readyState=${dbState})`);

  if (dbState !== 1) {
    console.log("[MongoDB] Dashboard and alerts will return empty data until MongoDB is available.");
  }

  try {
    await initOraclePool();
  } catch (e) {
    console.warn("[Oracle] Not available, skipping:", e.message);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
}

start();
