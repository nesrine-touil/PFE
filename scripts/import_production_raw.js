import XLSX from "xlsx";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import ProductionRaw from "../backend/models/ProductionRaw.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const COLUMN_MAP = {
  "Collection time": "collectionTime",
  "Work center code": "workCenter",
  "Work Center Name": "workCenterName",
  "Work unit name": "workUnit",
  "Collector": "operator",
  "Good product quantity": "goodQty",
  "Number of defective products": "defectsQty",
  "Scrap quantity": "scrapQty",
  "Work hours (seconds)": "workSeconds",
  "Theoretical working time of the workpiece": "theoreticalSeconds",
  "Execution work order number": "executionOrderNumber",
  "Order number": "orderNumber",
  "Product Material Code": "productCode",
  "Process Name": "processName",
  "Team Name": "teamName",
  "Operation type": "operationType",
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

function toNum(v) {
  if (v === "" || v === null || v === undefined) return 0;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

export async function importProductionRaw(filePath) {
  const resolvedPath = filePath || path.resolve(__dirname, "../data/tableau_unique_organise.xlsx");

  const wb = XLSX.readFile(resolvedPath);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  if (rawRows.length === 0) {
    return { ok: true, message: "No data rows found", inserted: 0, updated: 0 };
  }

  const records = [];
  let skipped = 0;

  for (const raw of rawRows) {
    const mapped = {};
    for (const [key, val] of Object.entries(raw)) {
      const cleaned = cleanHeader(key);
      if (COLUMN_MAP[cleaned]) {
        mapped[COLUMN_MAP[cleaned]] = val;
      }
    }

    const date = parseDate(mapped.collectionTime);
    const workCenter = String(mapped.workCenter || "").trim();
    const operator = String(mapped.operator || "").trim();

    if (!date || !workCenter) {
      skipped++;
      continue;
    }

    const goodQty = toNum(mapped.goodQty);
    const defectsQty = toNum(mapped.defectsQty);
    const scrapQty = toNum(mapped.scrapQty);
    const totalProduced = goodQty + defectsQty + scrapQty;
    const defectRate = totalProduced > 0 ? Number(((defectsQty / totalProduced) * 100).toFixed(2)) : 0;

    records.push({
      date,
      collectionTime: String(mapped.collectionTime || "").trim(),
      workCenter,
      workCenterName: String(mapped.workCenterName || "").trim(),
      workUnit: String(mapped.workUnit || "").trim(),
      operator,
      goodQty,
      defectsQty,
      scrapQty,
      targetQty: goodQty + defectsQty + scrapQty,
      workSeconds: toNum(mapped.workSeconds),
      theoreticalSeconds: toNum(mapped.theoreticalSeconds) * goodQty,
      defectRate,
      executionOrderNumber: String(mapped.executionOrderNumber || "").trim(),
      orderNumber: String(mapped.orderNumber || "").trim(),
      productCode: String(mapped.productCode || "").trim(),
      processName: String(mapped.processName || "").trim(),
      teamName: String(mapped.teamName || "").trim(),
      operationType: String(mapped.operationType || "").trim(),
    });
  }

  if (records.length === 0) {
    return { ok: true, rawRows: rawRows.length, skipped, inserted: 0, updated: 0, records: [] };
  }

  const ops = records.map((r) => ({
    updateOne: {
      filter: {
        date: r.date,
        workCenter: r.workCenter,
        operator: r.operator,
        collectionTime: r.collectionTime,
      },
      update: { $set: r },
      upsert: true,
    },
  }));

  const BATCH_SIZE = 5000;
  let totalInserted = 0;
  let totalUpdated = 0;

  for (let i = 0; i < ops.length; i += BATCH_SIZE) {
    const batch = ops.slice(i, i + BATCH_SIZE);
    const result = await ProductionRaw.bulkWrite(batch, { ordered: false });
    totalInserted += result.upsertedCount;
    totalUpdated += result.modifiedCount;
  }

  const dates = [...new Set(records.map((r) => r.date))].sort();
  const centers = [...new Set(records.map((r) => r.workCenter))].sort();
  const operators = [...new Set(records.map((r) => r.operator))].sort();

  return {
    ok: true,
    rawRows: rawRows.length,
    skipped,
    totalRecords: records.length,
    inserted: totalInserted,
    updated: totalUpdated,
    dateRange: { from: dates[0], to: dates[dates.length - 1] },
    uniqueDates: dates.length,
    workCenters: centers,
    operators,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!MONGODB_URI) { console.error("MONGODB_URI not set"); process.exit(1); }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log("[ProductionRaw] Connected to MongoDB");
  const result = await importProductionRaw(process.argv[2]);
  console.log("[ProductionRaw] Result:", JSON.stringify(result, null, 2));
  await mongoose.disconnect();
}
