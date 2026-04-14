import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import ProductionRaw from "../backend/models/ProductionRaw.js";
import ProductionDaily from "../backend/models/ProductionDaily.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function aggregateProductionDaily(dateFrom, dateTo) {
  const matchStage = {};
  if (dateFrom || dateTo) {
    matchStage.date = {};
    if (dateFrom) matchStage.date.$gte = dateFrom;
    if (dateTo) matchStage.date.$lte = dateTo;
  }

  const pipeline = [
    ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),
    {
      $group: {
        _id: { date: "$date", workUnit: "$workUnit" },
        goodQty: { $sum: "$goodQty" },
        defectsQty: { $sum: "$defectsQty" },
        scrapQty: { $sum: "$scrapQty" },
        workSeconds: { $sum: "$workSeconds" },
        theoreticalSeconds: { $sum: "$theoreticalSeconds" },
        targetQty: { $sum: "$targetQty" },
        rowCount: { $sum: 1 },
      },
    },
    { $sort: { "_id.date": 1, "_id.workUnit": 1 } },
  ];

  const aggregated = await ProductionRaw.aggregate(pipeline);

  if (aggregated.length === 0) {
    return { ok: true, message: "No raw data found to aggregate", inserted: 0, updated: 0, records: [] };
  }

  const records = aggregated.map((r) => {
    const targetQty = r.targetQty || (r.goodQty + r.defectsQty + r.scrapQty);
    const rendement = targetQty > 0 ? Number(((r.goodQty / targetQty) * 100).toFixed(2)) : 0;
    return {
      date: r._id.date,
      workUnit: r._id.workUnit || "UNKNOWN",
      goodQty: r.goodQty,
      defectsQty: r.defectsQty,
      scrapQty: r.scrapQty,
      workSeconds: r.workSeconds,
      theoreticalSeconds: r.theoreticalSeconds,
      _yield: rendement,
      _rowCount: r.rowCount,
    };
  });

  const ops = records.map((r) => ({
    updateOne: {
      filter: { date: r.date, workUnit: r.workUnit },
      update: {
        $set: {
          date: r.date,
          workUnit: r.workUnit,
          goodQty: r.goodQty,
          defectsQty: r.defectsQty,
          scrapQty: r.scrapQty,
          workSeconds: r.workSeconds,
          theoreticalSeconds: r.theoreticalSeconds,
        },
      },
      upsert: true,
    },
  }));

  const result = await ProductionDaily.bulkWrite(ops);

  const dates = [...new Set(records.map((r) => r.date))].sort();
  const units = [...new Set(records.map((r) => r.workUnit))].sort();

  return {
    ok: true,
    aggregatedRecords: records.length,
    inserted: result.upsertedCount,
    updated: result.modifiedCount,
    dateRange: { from: dates[0], to: dates[dates.length - 1] },
    uniqueDates: dates.length,
    workUnits: units,
    sample: records.slice(0, 5).map((r) => ({
      date: r.date,
      workUnit: r.workUnit,
      goodQty: r.goodQty,
      defectsQty: r.defectsQty,
      scrapQty: r.scrapQty,
      yield: r._yield,
      rawRows: r._rowCount,
    })),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!MONGODB_URI) { console.error("MONGODB_URI not set"); process.exit(1); }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log("[Aggregate] Connected to MongoDB");
  const result = await aggregateProductionDaily(process.argv[2], process.argv[3]);
  console.log("[Aggregate] Result:", JSON.stringify(result, null, 2));
  await mongoose.disconnect();
}
