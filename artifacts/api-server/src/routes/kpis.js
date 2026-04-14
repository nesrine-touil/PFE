import { Router } from "express";
import ProductionDaily from "../models/ProductionDaily.js";
import KpiDaily from "../models/KpiDaily.js";
import Alert from "../models/Alert.js";
import { requireAuth } from "../middlewares/auth.js";
import { isDbConnected } from "../config/db.js";

const router = Router();

function computeRendement(theoreticalSeconds, workSeconds) {
  if (theoreticalSeconds > 0 && workSeconds > 0) {
    return parseFloat(((theoreticalSeconds / workSeconds) * 100).toFixed(2));
  }
  return null;
}

function computeQuality(goodQty, productionTotal) {
  if (productionTotal > 0) {
    return parseFloat(((goodQty / productionTotal) * 100).toFixed(2));
  }
  return null;
}

function computeOee(availability, performance, quality) {
  if (availability != null && performance != null && quality != null) {
    return parseFloat(((availability / 100) * (performance / 100) * (quality / 100) * 100).toFixed(2));
  }
  return null;
}

function determineStatusColor(rendement, quality) {
  if (rendement != null && rendement < 70) return "red";
  if (quality != null && quality < 95) return "red";
  if (rendement != null && rendement < 85) return "orange";
  if (quality != null && quality < 98) return "orange";
  return "green";
}

function generateAlerts(date, workUnit, rendement, quality, oee) {
  const alerts = [];
  if (rendement != null && rendement < 70) {
    alerts.push({ date, workUnit, type: "rendement_critique", level: "red", message: `${workUnit}: Rendement critique (${rendement}%) - bien en dessous du seuil de 70%.` });
  } else if (rendement != null && rendement < 85) {
    alerts.push({ date, workUnit, type: "rendement_bas", level: "orange", message: `${workUnit}: Rendement bas (${rendement}%) - en dessous de l'objectif de 85%.` });
  }
  if (quality != null && quality < 95) {
    alerts.push({ date, workUnit, type: "qualite_critique", level: "red", message: `${workUnit}: Qualite critique (${quality}%) - taux de defauts eleve, seuil 95%.` });
  } else if (quality != null && quality < 98) {
    alerts.push({ date, workUnit, type: "qualite_basse", level: "orange", message: `${workUnit}: Qualite insuffisante (${quality}%) - en dessous de l'objectif de 98%.` });
  }
  if (oee != null && oee < 60) {
    alerts.push({ date, workUnit, type: "oee_critique", level: "red", message: `${workUnit}: OEE critique (${oee}%) - efficacite globale tres faible.` });
  } else if (oee != null && oee < 75) {
    alerts.push({ date, workUnit, type: "oee_bas", level: "orange", message: `${workUnit}: OEE bas (${oee}%) - efficacite globale a ameliorer.` });
  }
  return alerts;
}

function dateDaysAgo(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

router.post("/kpis/compute", requireAuth, async (req, res) => {
  try {
    const date = req.query.date || (req.body && req.body.date);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ ok: false, error: "Provide a valid date as ?date=YYYY-MM-DD" });
    }

    const records = await ProductionDaily.aggregate([
      { $match: { date } },
      {
        $group: {
          _id: "$workUnit",
          goodQty: { $sum: "$goodQty" },
          defectsQty: { $sum: "$defectsQty" },
          scrapQty: { $sum: "$scrapQty" },
          workSeconds: { $sum: "$workSeconds" },
          theoreticalSeconds: { $sum: "$theoreticalSeconds" },
        },
      },
    ]);

    if (records.length === 0) {
      return res.status(404).json({ ok: false, error: `No production data found for ${date}.` });
    }

    const kpiOps = [];
    const allAlerts = [];
    for (const rec of records) {
      const workUnit = rec._id;
      const productionTotal = rec.goodQty + rec.defectsQty + rec.scrapQty;
      const rendement = computeRendement(rec.theoreticalSeconds, rec.workSeconds);
      const quality = computeQuality(rec.goodQty, productionTotal);
      const oee = computeOee(100, rendement, quality);
      const statusColor = determineStatusColor(rendement, quality);

      kpiOps.push({
        updateOne: {
          filter: { date, workUnit },
          update: { $set: { date, workUnit, production: productionTotal, goodQty: rec.goodQty, rendement, quality, oee, statusColor } },
          upsert: true,
        },
      });
      allAlerts.push(...generateAlerts(date, workUnit, rendement, quality, oee));
    }

    await KpiDaily.bulkWrite(kpiOps, { ordered: false });
    await Alert.deleteMany({ date });
    if (allAlerts.length > 0) await Alert.insertMany(allAlerts);

    const savedKpis = await KpiDaily.find({ date }).sort({ workUnit: 1 }).lean();
    res.json({ ok: true, date, workUnitsProcessed: records.length, kpis: savedKpis, alertsGenerated: allAlerts.length, alerts: allAlerts });
  } catch (err) {
    console.error("KPI compute error:", err);
    res.status(500).json({ ok: false, error: "KPI computation failed: " + err.message });
  }
});

router.get("/kpis", async (req, res) => {
  if (!isDbConnected()) {
    return res.json({ ok: true, summary: {}, daily: [], workUnits: [], _noDb: true });
  }

  try {
    const today = new Date().toISOString().split("T")[0];
    const to = req.query.to || today;
    const from = req.query.from || dateDaysAgo(to, 29);
    const workUnitFilter = req.query.workUnit || null;

    const match = { date: { $gte: from, $lte: to } };
    if (workUnitFilter) match.workUnit = workUnitFilter;

    const daily = await ProductionDaily.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$date",
          goodQty: { $sum: "$goodQty" },
          defectsQty: { $sum: "$defectsQty" },
          scrapQty: { $sum: "$scrapQty" },
          workSeconds: { $sum: "$workSeconds" },
          theoreticalSeconds: { $sum: "$theoreticalSeconds" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const series = daily.map((d) => {
      const total = d.goodQty + d.defectsQty + d.scrapQty;
      const quality = total > 0 ? Number(((d.goodQty / total) * 100).toFixed(2)) : 100;
      const performance = d.workSeconds > 0 && d.theoreticalSeconds > 0
        ? Number(((d.theoreticalSeconds / d.workSeconds) * 100).toFixed(2))
        : null;
      const availability = 100;
      const oee = performance != null ? Number(((availability / 100) * (performance / 100) * (quality / 100) * 100).toFixed(2)) : null;
      return { date: d._id, goodQty: d.goodQty, productionTotal: total, losses: d.defectsQty + d.scrapQty, quality, performance, availability, oee, workSeconds: d.workSeconds, theoreticalSeconds: d.theoreticalSeconds };
    });

    const totGood = series.reduce((a, s) => a + s.goodQty, 0);
    const totProd = series.reduce((a, s) => a + s.productionTotal, 0);
    const totWork = series.reduce((a, s) => a + s.workSeconds, 0);
    const totTheo = series.reduce((a, s) => a + s.theoreticalSeconds, 0);
    const totLosses = series.reduce((a, s) => a + s.losses, 0);

    const avgQuality = totProd > 0 ? Number(((totGood / totProd) * 100).toFixed(2)) : 100;
    const avgPerformance = totWork > 0 && totTheo > 0 ? Number(((totTheo / totWork) * 100).toFixed(2)) : null;
    const avgAvailability = 100;
    const avgOee = avgPerformance != null ? Number(((avgAvailability / 100) * (avgPerformance / 100) * (avgQuality / 100) * 100).toFixed(2)) : null;

    const workUnits = await ProductionDaily.distinct("workUnit");

    res.json({
      ok: true,
      from,
      to,
      summary: {
        totalProduction: totProd,
        totalGood: totGood,
        totalLosses: totLosses,
        avgQuality,
        avgPerformance,
        avgAvailability,
        avgOee,
        daysCount: series.length,
      },
      daily: series,
      workUnits,
    });
  } catch (err) {
    console.error("KPIs query error:", err);
    res.status(500).json({ ok: false, error: "KPIs query failed: " + err.message });
  }
});

router.get("/alerts", async (req, res) => {
  if (!isDbConnected()) {
    return res.json({ ok: true, total: 0, count: 0, skip: 0, limit: 200, alerts: [], _noDb: true });
  }
  try {
    const filter = {};
    if (req.query.date) filter.date = req.query.date;
    if (req.query.workUnit) filter.workUnit = req.query.workUnit;
    if (req.query.level) filter.level = req.query.level;
    if (req.query.type) filter.type = req.query.type;

    const sort = { date: -1, level: 1, workUnit: 1 };
    const limit = Math.min(parseInt(req.query.limit) || 200, 2000);
    const skip = parseInt(req.query.skip) || 0;

    const [alerts, total] = await Promise.all([
      Alert.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Alert.countDocuments(filter),
    ]);
    res.json({ ok: true, total, count: alerts.length, skip, limit, alerts });
  } catch (err) {
    console.error("Alerts query error:", err.message);
    res.json({ ok: true, total: 0, count: 0, skip: 0, limit: 200, alerts: [], _error: err.message });
  }
});

export default router;
