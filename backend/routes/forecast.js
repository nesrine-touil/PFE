import { Router } from "express";
import axios from "axios";
import ProductionDaily from "../models/ProductionDaily.js";
import Forecast from "../models/Forecast.js";
import { isDbConnected } from "../config/db.js";

const router = Router();
const AI_URL = process.env.AI_SERVICE_URL || "http://localhost:8000";

let aiAvailable = null;
let aiCheckTime = 0;
const AI_CHECK_INTERVAL = 60000;

async function checkAiAvailable() {
  const now = Date.now();
  if (aiAvailable !== null && now - aiCheckTime < AI_CHECK_INTERVAL) return aiAvailable;
  try {
    await axios.get(`${AI_URL}/health`, { timeout: 1500 });
    aiAvailable = true;
  } catch (_) {
    aiAvailable = false;
  }
  aiCheckTime = now;
  return aiAvailable;
}

function dateDaysAgo(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function dateAddDays(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function movingAverageForecast(records, windowSize = 7) {
  if (records.length === 0) return null;
  const totals = records.map((r) => (r.goodQty || 0) + (r.defectsQty || 0) + (r.scrapQty || 0));
  const window = totals.slice(0, Math.min(windowSize, totals.length));
  const mean = window.reduce((a, b) => a + b, 0) / window.length;
  const variance = window.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / window.length;
  const stdDev = Math.sqrt(variance);
  const yhat = Math.round(mean);
  const yhatLower = Math.max(0, Math.round(mean - 1.96 * stdDev));
  const yhatUpper = Math.round(mean + 1.96 * stdDev);
  const confidence = Math.min(99, Math.max(50, Math.round(100 - (stdDev / (mean || 1)) * 100)));
  return { yhat, yhatLower, yhatUpper, confidence, modelVersion: "moving-avg-7d" };
}

router.get("/forecast", async (req, res) => {
  if (!isDbConnected()) {
    return res.json({ ok: true, forecasts: [], _noDb: true });
  }

  try {
    const today = new Date().toISOString().split("T")[0];
    const baseDate = req.query.date || today;
    const workUnitFilter = req.query.workUnit || null;
    const days = Math.min(parseInt(req.query.days) || 7, 30);

    const recentStart = dateDaysAgo(baseDate, 29);
    const recentMatch = { date: { $gte: recentStart, $lte: baseDate } };
    if (workUnitFilter) recentMatch.workUnit = workUnitFilter;

    const recentData = await ProductionDaily.find(recentMatch).sort({ date: -1 }).lean();

    const workUnitGroups = {};
    for (const r of recentData) {
      if (!workUnitGroups[r.workUnit]) workUnitGroups[r.workUnit] = [];
      workUnitGroups[r.workUnit].push(r);
    }

    const workUnits = Object.keys(workUnitGroups).sort();
    const forecasts = [];

    const useAi = await checkAiAvailable();

    for (const wu of workUnits) {
      const wuRecords = workUnitGroups[wu];

      for (let d = 1; d <= days; d++) {
        const forecastDate = dateAddDays(baseDate, d);

        const stored = await Forecast.findOne({ forecastForDate: forecastDate, workUnit: wu }).lean();
        if (stored) {
          forecasts.push({
            forecastForDate: stored.forecastForDate,
            workUnit: stored.workUnit,
            yhat: stored.yhat,
            yhatLower: stored.yhatLower,
            yhatUpper: stored.yhatUpper,
            confidence: stored.confidence || 75,
            modelVersion: stored.modelVersion,
            source: "stored",
          });
          continue;
        }

        let aiResult = null;
        if (useAi) {
          try {
            const totals = wuRecords.map((r) => (r.goodQty || 0) + (r.defectsQty || 0) + (r.scrapQty || 0));
            const features = {
              lag_1: totals[0] || 0,
              lag_7: totals.length >= 7 ? totals[6] : totals[totals.length - 1],
              rolling_mean_7: totals.slice(0, 7).reduce((a, b) => a + b, 0) / Math.min(totals.length, 7),
              workSeconds: wuRecords[0]?.workSeconds || 0,
            };
            const fd = new Date(forecastDate + "T00:00:00Z");
            features.day_of_week = fd.getUTCDay();
            features.is_weekend = fd.getUTCDay() >= 5 ? 1 : 0;

            const aiRes = await axios.post(`${AI_URL}/predict`, { date: forecastDate, workUnit: wu, features }, { timeout: 3000 });
            aiResult = {
              forecastForDate: forecastDate, workUnit: wu,
              yhat: aiRes.data.yhat, yhatLower: aiRes.data.yhat_lower, yhatUpper: aiRes.data.yhat_upper,
              confidence: aiRes.data.confidence, modelVersion: aiRes.data.model_version, source: "ai",
            };
          } catch (_) {
            aiAvailable = false;
          }
        }

        if (aiResult) {
          forecasts.push(aiResult);
          await Forecast.findOneAndUpdate(
            { forecastForDate: forecastDate, workUnit: wu },
            { $set: { yhat: aiResult.yhat, yhatLower: aiResult.yhatLower, yhatUpper: aiResult.yhatUpper, confidence: aiResult.confidence, modelVersion: aiResult.modelVersion } },
            { upsert: true }
          ).catch(() => {});
        } else {
          const fallback = movingAverageForecast(wuRecords);
          if (fallback) {
            forecasts.push({ forecastForDate: forecastDate, workUnit: wu, ...fallback, source: "moving-average" });
            await Forecast.findOneAndUpdate(
              { forecastForDate: forecastDate, workUnit: wu },
              { $set: { yhat: fallback.yhat, yhatLower: fallback.yhatLower, yhatUpper: fallback.yhatUpper, confidence: fallback.confidence, modelVersion: fallback.modelVersion } },
              { upsert: true }
            ).catch(() => {});
          }
        }
      }
    }

    const historySeries = await ProductionDaily.aggregate([
      { $match: recentMatch },
      { $group: { _id: "$date", productionTotal: { $sum: { $add: ["$goodQty", "$defectsQty", "$scrapQty"] } } } },
      { $sort: { _id: 1 } },
    ]);

    const allWorkUnits = await ProductionDaily.distinct("workUnit");

    res.json({
      ok: true,
      baseDate,
      days,
      forecasts,
      history: historySeries.map((s) => ({ date: s._id, productionTotal: s.productionTotal })),
      workUnits: allWorkUnits,
    });
  } catch (err) {
    console.error("Forecast error:", err);
    res.status(500).json({ ok: false, error: "Forecast failed: " + err.message });
  }
});

export default router;
