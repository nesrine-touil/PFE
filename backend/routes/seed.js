import { Router } from "express";
import ProductionDaily from "../models/ProductionDaily.js";
import { isDbConnected } from "../config/db.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

const DEMO_WORK_UNITS = [
  "HBQ-804",
  "HBQ-922-1",
  "HBQ-922-2",
  "ZX3A-4",
  "BZW-882DH50",
  "HBQ-4040E",
];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function formatDate(d) {
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

router.post("/seed-demo", requireAuth, async (req, res) => {
  if (!isDbConnected()) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  try {
    const today = new Date();
    const ops = [];

    for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - dayOffset);

      if (d.getUTCDay() === 0) continue;

      const dateStr = formatDate(d);

      for (const wu of DEMO_WORK_UNITS) {
        const goodQty = randomInt(800, 5000);
        const defectsQty = randomInt(0, Math.floor(goodQty * 0.05));
        const scrapQty = randomInt(0, Math.floor(goodQty * 0.03));
        const workSeconds = randomInt(25000, 40000);
        const theoreticalSeconds = Math.round(goodQty * randomInt(5, 15));

        ops.push({
          updateOne: {
            filter: { date: dateStr, workUnit: wu },
            update: {
              $set: { goodQty, defectsQty, scrapQty, workSeconds, theoreticalSeconds },
            },
            upsert: true,
          },
        });
      }
    }

    const result = await ProductionDaily.bulkWrite(ops);

    res.json({
      ok: true,
      inserted: result.upsertedCount,
      modified: result.modifiedCount,
      total: ops.length,
    });
  } catch (err) {
    console.error("Seed error:", err);
    res.status(500).json({ ok: false, error: "Seed failed: " + err.message });
  }
});

export default router;
