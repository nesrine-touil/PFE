import { Router } from "express";
import Settings from "../models/Settings.js";
import { requireAuth } from "../middlewares/auth.js";
import { isDbConnected } from "../config/db.js";

const router = Router();

const DEFAULT_SETTINGS = {
  globalObjective: 0,
  objectivesByWorkUnit: [],
  thresholds: {
    rendementWarning: 85,
    rendementCritical: 70,
    pertesWarning: 10,
    pertesCritical: 20,
  },
  forecastEnabled: true,
  updatedAt: new Date().toISOString(),
};

async function getOrCreateSettings() {
  let doc = await Settings.findOne().lean();
  if (!doc) {
    doc = await new Settings({}).save();
    doc = doc.toObject();
  }
  return doc;
}

router.get("/settings", requireAuth, async (req, res) => {
  if (!isDbConnected()) {
    return res.json({ ok: true, settings: { ...DEFAULT_SETTINGS }, _noDb: true });
  }

  try {
    const settings = await getOrCreateSettings();
    res.json({ ok: true, settings });
  } catch (err) {
    console.error("Settings GET error:", err.message);
    res.json({ ok: true, settings: { ...DEFAULT_SETTINGS }, _error: err.message });
  }
});

router.put("/settings", requireAuth, async (req, res) => {
  if (!isDbConnected()) {
    return res.status(503).json({ ok: false, error: "Database not connected." });
  }

  try {
    const { globalObjective, objectivesByWorkUnit, thresholds, forecastEnabled } = req.body;

    const update = {};

    if (globalObjective !== undefined) {
      if (typeof globalObjective !== "number" || globalObjective < 0) {
        return res.status(400).json({ ok: false, error: "globalObjective must be a non-negative number." });
      }
      update.globalObjective = globalObjective;
    }

    if (objectivesByWorkUnit !== undefined) {
      if (!Array.isArray(objectivesByWorkUnit)) {
        return res.status(400).json({ ok: false, error: "objectivesByWorkUnit must be an array." });
      }
      for (const item of objectivesByWorkUnit) {
        if (!item.workUnit || typeof item.workUnit !== "string") {
          return res.status(400).json({ ok: false, error: "Each objectivesByWorkUnit item needs a workUnit string." });
        }
        if (typeof item.objective !== "number" || item.objective < 0) {
          return res.status(400).json({ ok: false, error: `Invalid objective for workUnit "${item.workUnit}".` });
        }
      }
      update.objectivesByWorkUnit = objectivesByWorkUnit;
    }

    if (thresholds !== undefined) {
      if (typeof thresholds !== "object" || thresholds === null) {
        return res.status(400).json({ ok: false, error: "thresholds must be an object." });
      }
      const t = thresholds;
      const nums = ["rendementWarning", "rendementCritical", "pertesWarning", "pertesCritical"];
      for (const key of nums) {
        if (t[key] !== undefined && (typeof t[key] !== "number" || t[key] < 0)) {
          return res.status(400).json({ ok: false, error: `thresholds.${key} must be a non-negative number.` });
        }
      }
      update.thresholds = t;
    }

    if (forecastEnabled !== undefined) {
      if (typeof forecastEnabled !== "boolean") {
        return res.status(400).json({ ok: false, error: "forecastEnabled must be a boolean." });
      }
      update.forecastEnabled = forecastEnabled;
    }

    update.updatedAt = new Date();

    let doc = await Settings.findOne();
    if (!doc) {
      doc = new Settings(update);
      await doc.save();
    } else {
      Object.assign(doc, update);
      await doc.save();
    }

    res.json({ ok: true, settings: doc.toObject() });
  } catch (err) {
    console.error("Settings PUT error:", err.message);
    res.status(500).json({ ok: false, error: "Failed to save settings: " + err.message });
  }
});

export default router;
