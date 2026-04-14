import { Router } from "express";
import { getOraclePool, isOracleConnected } from "../config/oracle.js";
import CleanedData from "../models/CleanedData.js";
import axios from "axios";

const router = Router();

// ─── Demo / mock data (used when Oracle is unreachable) ───────────────────────

function generateMockOracleRows(count = 20) {
  const workUnits = ["Unité A", "Unité B", "Unité C", "Unité D"];
  const workCenters = ["WC-01", "WC-02", "WC-03"];
  const rows = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);
    rows.push({
      COLLECTION_TIME: date.toISOString(),
      WORK_CENTER_CODE: workCenters[i % workCenters.length],
      WORK_UNIT_NAME: workUnits[i % workUnits.length],
      GOOD_QTY: Math.floor(Math.random() * 500 + 200),
      DEFECTS_QTY: Math.floor(Math.random() * 30),
      DOWNTIME_MIN: i % 5 === 0 ? Math.floor(Math.random() * 60) : null,
      OPERATOR: i % 3 === 0 ? "  Ahmed  " : null,
      SHIFT: ["Matin", "Après-Midi", "Nuit"][i % 3],
    });
  }
  return rows;
}

// ─── Cleaning helpers ─────────────────────────────────────────────────────────

function cleanValue(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === "string") return val.trim().toLowerCase();
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return val;
}

function cleanRecord(rawRecord) {
  const cleaned = {};
  for (const [key, value] of Object.entries(rawRecord)) {
    const cleanedVal = cleanValue(value);
    if (cleanedVal !== null && cleanedVal !== "") {
      const normalizedKey = key.trim().toLowerCase().replace(/\s+/g, "_");
      cleaned[normalizedKey] = cleanedVal;
    }
  }
  return cleaned;
}

// ─── POST /api/import-from-oracle ─────────────────────────────────────────────

router.post("/import-from-oracle", async (req, res) => {
  const steps = [];
  const log = (msg) => {
    console.log(`[Demo Pipeline] ${msg}`);
    steps.push(msg);
  };

  const demoMode = req.query.demo === "true";

  try {
    // ── Step 1: Fetch from Oracle ─────────────────────────────────────────────
    log("Fetching data from Oracle...");

    let rows = [];
    let columns = [];

    if (demoMode) {
      // Simulate Oracle data for demo purposes
      log("(Demo mode: using simulated Oracle data — real Oracle is on private network)");
      rows = generateMockOracleRows(20);
      columns = Object.keys(rows[0]);
      log(`Fetched ${rows.length} row(s) from Oracle table "PRODUCTION_DATA" (simulated, limit 50).`);
    } else {
      if (!isOracleConnected()) {
        return res.status(503).json({
          ok: false,
          error:
            "Oracle is not connected. Use ?demo=true for a simulated pipeline demo, or check ORACLE_USER / ORACLE_PASSWORD / ORACLE_CONNECT_STRING.",
          steps,
        });
      }

      const table = process.env.ORACLE_TABLE || "PRODUCTION_DATA";
      const pool = getOraclePool();
      const conn = await pool.getConnection();

      try {
        const result = await conn.execute(
          `SELECT * FROM ${table} WHERE ROWNUM <= 50`,
          [],
          { outFormat: 4002 } // OUT_FORMAT_OBJECT
        );
        rows = result.rows || [];
        columns = (result.metaData || []).map((m) => m.name);
        log(`Fetched ${rows.length} row(s) from Oracle table "${table}" (limit 50).`);
      } finally {
        await conn.close();
      }
    }

    if (rows.length === 0) {
      log("No rows returned from Oracle. Pipeline stopped.");
      return res.json({ ok: true, steps, recordCount: 0, message: "No data in Oracle table." });
    }

    // ── Step 2: Clean ─────────────────────────────────────────────────────────
    log("Cleaning data...");

    const before = rows.length;
    const cleanedRecords = rows
      .map(cleanRecord)
      .filter((r) => Object.keys(r).length > 0);
    const dropped = before - cleanedRecords.length;

    log(`Trimmed strings, converted to lowercase, removed null values, normalized field names.`);
    log(
      `${cleanedRecords.length} valid record(s) ready` +
        (dropped > 0 ? ` (${dropped} dropped — all-null rows)` : "") +
        "."
    );

    // ── Step 3: Save to MongoDB ───────────────────────────────────────────────
    log("Saving to MongoDB...");

    const batchId = `batch_${Date.now()}`;

    // Keep only the latest demo batch to avoid clutter
    await CleanedData.deleteMany({});

    await CleanedData.create({
      source: demoMode ? "oracle_simulated" : "oracle",
      batchId,
      importedAt: new Date(),
      recordCount: cleanedRecords.length,
      records: cleanedRecords,
    });

    log(`Saved batch "${batchId}" with ${cleanedRecords.length} record(s) to MongoDB (collection: cleaned_data).`);

    // ── Step 4: Call AI service ───────────────────────────────────────────────
    let aiResult = null;
    try {
      const aiUrl = process.env.AI_SERVICE_URL || "http://localhost:8000";
      const aiResponse = await axios.get(`${aiUrl}/analyze`, { timeout: 8000 });
      aiResult = aiResponse.data;
      log(`AI service analyzed the data → ${aiResult.summary}`);
    } catch (aiErr) {
      log(`AI service unavailable (${aiErr.message}) — pipeline still succeeded.`);
    }

    // ── Step 5: Done ──────────────────────────────────────────────────────────
    log("Pipeline completed successfully ✓");

    return res.json({
      ok: true,
      demoMode,
      steps,
      batchId,
      recordCount: cleanedRecords.length,
      columns: columns.length ? columns : Object.keys(cleanedRecords[0] || {}),
      sampleRecord: cleanedRecords[0] || null,
      aiAnalysis: aiResult,
    });
  } catch (err) {
    console.error(`[Demo Pipeline] ERROR: ${err.message}`);
    steps.push(`ERROR: ${err.message}`);
    return res.status(500).json({ ok: false, error: err.message, steps });
  }
});

export default router;
