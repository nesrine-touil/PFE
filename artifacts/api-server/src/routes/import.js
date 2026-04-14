import { Router } from "express";
import { requireAuth } from "../middlewares/auth.js";
import { importProductionExcel } from "../../scripts/import_production_excel.js";
import { importOeeExcel } from "../../scripts/import_oee_excel.js";
import { importMonthlySummary } from "../../scripts/import_monthly_summary.js";
import { importTableauUnique } from "../../scripts/import_tableau_unique.js";
import { importProductionRaw } from "../../scripts/import_production_raw.js";
import { aggregateProductionDaily } from "../../scripts/aggregate_production_daily.js";

const router = Router();

router.post("/import/production", requireAuth, async (req, res) => {
  try {
    const filePath = (req.body && req.body.filePath) || undefined;
    const result = await importProductionExcel(filePath);
    res.json(result);
  } catch (err) {
    console.error("[Import Production] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post("/import/oee", requireAuth, async (req, res) => {
  try {
    const filePath = (req.body && req.body.filePath) || undefined;
    const result = await importOeeExcel(filePath);
    res.json(result);
  } catch (err) {
    console.error("[Import OEE] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post("/import/monthly-summary", requireAuth, async (req, res) => {
  try {
    const filePath = (req.body && req.body.filePath) || undefined;
    const month = (req.body && req.body.month) || undefined;
    const result = await importMonthlySummary(filePath, month);
    res.json(result);
  } catch (err) {
    console.error("[Import Monthly Summary] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post("/import/tableau-unique", requireAuth, async (req, res) => {
  try {
    const filePath = (req.body && req.body.filePath) || undefined;
    const result = await importTableauUnique(filePath);
    res.json(result);
  } catch (err) {
    console.error("[Import TableauUnique] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post("/import/production-raw", requireAuth, async (req, res) => {
  try {
    const filePath = (req.body && req.body.filePath) || undefined;
    const result = await importProductionRaw(filePath);
    res.json(result);
  } catch (err) {
    console.error("[Import ProductionRaw] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post("/aggregate/production-daily", requireAuth, async (req, res) => {
  try {
    const dateFrom = (req.body && req.body.dateFrom) || undefined;
    const dateTo = (req.body && req.body.dateTo) || undefined;
    const result = await aggregateProductionDaily(dateFrom, dateTo);
    res.json(result);
  } catch (err) {
    console.error("[Aggregate ProductionDaily] Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;
