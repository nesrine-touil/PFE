import XLSX from "xlsx";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const COLUMN_MAP = {
  "工作单元名称": "workUnit",
  "Work unit name": "workUnit",
  "日期": "date",
  "Date": "date",
  "合格数": "goodQty",
  "Good quantity": "goodQty",
  "不合格数": "defectsQty",
  "Defective quantity": "defectsQty",
  "计划停机时间(h)": "plannedDowntimeH",
  "Planned downtime (h)": "plannedDowntimeH",
  "非计划停机时间(h)": "unplannedDowntimeH",
  "Unplanned downtime (h)": "unplannedDowntimeH",
  "维修停机时间(h)": "maintenanceDowntimeH",
  "Maintenance downtime (h)": "maintenanceDowntimeH",
  "使用时间(h)": "usageTimeH",
  "Usage time (h)": "usageTimeH",
  "汇总时间(h)": "totalTimeH",
  "Total time (h)": "totalTimeH",
  "理论生产时间(h)": "theoreticalProductionH",
  "Theoretical production time (h)": "theoreticalProductionH",
  "理论换型时间(h)": "theoreticalChangeoverH",
  "Theoretical changeover time (h)": "theoreticalChangeoverH",
  "实际换型时间(h)": "actualChangeoverH",
  "Actual changeover time (h)": "actualChangeoverH",
  "合格率": "qualityRate",
  "Quality rate": "qualityRate",
  "时间稼动率": "availability",
  "Availability": "availability",
  "性能稼动率": "performance",
  "Performance": "performance",
  "OE": "oe",
  "OEE": "oee",
  "班次": "shift",
  "Shift": "shift",
  "设备编码": "equipmentCode",
  "Equipment code": "equipmentCode",
  "工作中心编码": "workCenterCode",
  "Work center code": "workCenterCode",
  "工作中心名称": "workCenterName",
  "Work center name": "workCenterName",
  "工作单元编码": "workUnitCode",
  "Work unit code": "workUnitCode",
};

function cleanHeader(s) {
  return s.replace(/<[^>]*>/g, "").trim();
}

function parseDate(raw) {
  if (!raw) return null;
  const str = String(raw).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const match2 = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (match2) return `${match2[1]}-${match2[2].padStart(2, "0")}-${match2[3].padStart(2, "0")}`;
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

function toPercent(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  if (isNaN(n)) return null;
  return n > 1 ? n : n * 100;
}

const oeeSchema = new mongoose.Schema({
  date: { type: String, required: true, index: true },
  workUnit: { type: String, required: true, index: true },
  shift: { type: String, default: "" },
  goodQty: { type: Number, default: 0 },
  defectsQty: { type: Number, default: 0 },
  production: { type: Number, default: 0 },
  qualityRate: { type: Number, default: null },
  availability: { type: Number, default: null },
  performance: { type: Number, default: null },
  oe: { type: Number, default: null },
  oee: { type: Number, default: null },
  plannedDowntimeH: { type: Number, default: 0 },
  unplannedDowntimeH: { type: Number, default: 0 },
  maintenanceDowntimeH: { type: Number, default: 0 },
  usageTimeH: { type: Number, default: 0 },
  totalTimeH: { type: Number, default: 0 },
  theoreticalProductionH: { type: Number, default: 0 },
  theoreticalChangeoverH: { type: Number, default: 0 },
  actualChangeoverH: { type: Number, default: 0 },
});
oeeSchema.index({ date: 1, workUnit: 1 }, { unique: true });

export async function importOeeExcel(filePath) {
  const resolvedPath = filePath || path.resolve(__dirname, "../data/OEE\u660E\u7EC6.xlsx");

  const wb = XLSX.readFile(resolvedPath);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  if (rawRows.length === 0) {
    return { ok: true, message: "No data rows found in OEE Excel file", inserted: 0, updated: 0 };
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

  let skipped = 0;
  const records = [];
  for (const row of rows) {
    const date = parseDate(row.date);
    const workUnit = String(row.workUnit || "").trim();
    if (!date || !workUnit) {
      skipped++;
      continue;
    }
    const good = toNum(row.goodQty);
    const defects = toNum(row.defectsQty);
    records.push({
      date,
      workUnit,
      shift: String(row.shift || "").trim(),
      goodQty: good,
      defectsQty: defects,
      production: good + defects,
      qualityRate: toPercent(row.qualityRate),
      availability: toPercent(row.availability),
      performance: toPercent(row.performance),
      oe: toPercent(row.oe),
      oee: toPercent(row.oee),
      plannedDowntimeH: toNum(row.plannedDowntimeH),
      unplannedDowntimeH: toNum(row.unplannedDowntimeH),
      maintenanceDowntimeH: toNum(row.maintenanceDowntimeH),
      usageTimeH: toNum(row.usageTimeH),
      totalTimeH: toNum(row.totalTimeH),
      theoreticalProductionH: toNum(row.theoreticalProductionH),
      theoreticalChangeoverH: toNum(row.theoreticalChangeoverH),
      actualChangeoverH: toNum(row.actualChangeoverH),
    });
  }

  let OeeDaily;
  try {
    OeeDaily = mongoose.model("OeeDaily");
  } catch {
    OeeDaily = mongoose.model("OeeDaily", oeeSchema, "oee_daily");
  }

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

  const result = await OeeDaily.bulkWrite(ops);

  return {
    ok: true,
    rawRows: rawRows.length,
    skipped,
    aggregatedRecords: records.length,
    inserted: result.upsertedCount,
    updated: result.modifiedCount,
    records: records.map((r) => ({
      date: r.date,
      workUnit: r.workUnit,
      oee: r.oee,
      qualityRate: r.qualityRate,
      availability: r.availability,
      performance: r.performance,
    })),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!MONGODB_URI) { console.error("MONGODB_URI not set"); process.exit(1); }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log("[OEE Import] Connected to MongoDB");
  const result = await importOeeExcel(process.argv[2]);
  console.log("[OEE Import] Result:", JSON.stringify(result, null, 2));
  await mongoose.disconnect();
}
