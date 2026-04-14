import XLSX from "xlsx";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import ProductionDailyModel from "../backend/models/ProductionDaily.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const COLUMN_MAP = {
  "Collection time": "collectionTime",
  "Work unit name": "workUnit",
  "Good product quantity": "goodQty",
  "Number of defective products": "defectsQty",
  "Scrap quantity": "scrapQty",
  "Work hours (seconds)": "workSeconds",
  "Theoretical working time of the workpiece": "theoreticalPerPiece",
};

function cleanHeader(s) {
  return s.replace(/<[^>]*>/g, "").trim();
}

function parseDate(raw) {
  if (!raw) return null;
  const str = String(raw).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  if (typeof raw === "number") {
    const d = XLSX.SSF.parse_date_code(raw);
    if (d) return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
  }
  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) return parsed.toISOString().split("T")[0];
  return null;
}

export async function importTableauUnique(filePath) {
  const resolvedPath = filePath || path.resolve(__dirname, "../data/tableau_unique_organise.xlsx");

  const wb = XLSX.readFile(resolvedPath);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  if (rawRows.length === 0) {
    return { ok: true, message: "No data rows found", inserted: 0, updated: 0 };
  }

  const rows = rawRows.map((raw) => {
    const mapped = {};
    for (const [key, val] of Object.entries(raw)) {
      const cleaned = cleanHeader(key);
      if (COLUMN_MAP[cleaned]) {
        mapped[COLUMN_MAP[cleaned]] = val;
      }
    }
    return mapped;
  });

  const groups = {};
  let skipped = 0;
  for (const row of rows) {
    const date = parseDate(row.collectionTime);
    const workUnit = String(row.workUnit || "").trim();
    if (!date || !workUnit) {
      skipped++;
      continue;
    }
    const key = `${date}|${workUnit}`;
    if (!groups[key]) {
      groups[key] = { date, workUnit, goodQty: 0, defectsQty: 0, scrapQty: 0, workSeconds: 0, theoreticalSeconds: 0 };
    }
    const g = groups[key];
    const good = Number(row.goodQty) || 0;
    g.goodQty += good;
    g.defectsQty += Number(row.defectsQty) || 0;
    g.scrapQty += Number(row.scrapQty) || 0;
    g.workSeconds += Number(row.workSeconds) || 0;
    g.theoreticalSeconds += (Number(row.theoreticalPerPiece) || 0) * good;
  }

  const records = Object.values(groups);

  if (records.length === 0) {
    return { ok: true, rawRows: rawRows.length, skipped, aggregatedRecords: 0, inserted: 0, updated: 0, records: [] };
  }

  const ops = records.map((r) => ({
    updateOne: {
      filter: { date: r.date, workUnit: r.workUnit },
      update: { $set: r },
      upsert: true,
    },
  }));

  const result = await ProductionDailyModel.bulkWrite(ops);

  const dates = records.map((r) => r.date).sort();
  const units = [...new Set(records.map((r) => r.workUnit))].sort();

  return {
    ok: true,
    rawRows: rawRows.length,
    skipped,
    aggregatedRecords: records.length,
    inserted: result.upsertedCount,
    updated: result.modifiedCount,
    dateRange: { from: dates[0], to: dates[dates.length - 1] },
    uniqueDates: new Set(dates).size,
    workUnits: units,
    sample: records.slice(0, 5).map((r) => ({
      date: r.date,
      workUnit: r.workUnit,
      goodQty: r.goodQty,
      defectsQty: r.defectsQty,
      scrapQty: r.scrapQty,
    })),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!MONGODB_URI) { console.error("MONGODB_URI not set"); process.exit(1); }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log("[TableauUnique] Connected to MongoDB");
  const result = await importTableauUnique(process.argv[2]);
  console.log("[TableauUnique] Result:", JSON.stringify(result, null, 2));
  await mongoose.disconnect();
}
