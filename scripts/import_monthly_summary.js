import XLSX from "xlsx";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const WORKSHOP_SECTIONS = [
  {
    nameRow: 3,
    nameCol: 1,
    headerRow: 5,
    dataStartRow: 7,
    cols: {
      workstation: 1,
      workers: 2,
      plannedQty: 3,
      goodQty: 4,
      defectsQty: 5,
      scrapQty: 6,
    },
  },
  {
    nameRow: 3,
    nameCol: 8,
    headerRow: 6,
    dataStartRow: 8,
    cols: {
      workstation: 8,
      workers: 9,
      plannedQty: 10,
      goodQty: 11,
      defectsQty: 12,
      scrapQty: 13,
    },
  },
  {
    nameRow: 5,
    nameCol: 14,
    headerRow: 7,
    dataStartRow: 7,
    cols: {
      workstation: 15,
      workers: 16,
      plannedQty: 17,
      goodQty: 18,
      defectsQty: 19,
      scrapQty: 20,
    },
  },
];

function cellVal(sheet, r, c) {
  const cell = sheet[XLSX.utils.encode_cell({ r, c })];
  return cell ? cell.v : null;
}

function toNum(v) {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function extractWorkshopName(raw) {
  if (!raw) return null;
  const str = String(raw).trim();
  const match = str.match(/^\[([^\]]+)\]\s*(.+)$/);
  if (match) return match[1];
  return str;
}

function detectMonth(wb) {
  if (wb.Props && wb.Props.CreatedDate) {
    const d = new Date(wb.Props.CreatedDate);
    if (!isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    }
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const monthlySummarySchema = new mongoose.Schema({
  month: { type: String, required: true, index: true, match: [/^\d{4}-\d{2}$/, "month must be YYYY-MM"] },
  workshop: { type: String, required: true, index: true, trim: true },
  workshopFullName: { type: String, default: "" },
  workstationCount: { type: Number, default: 0 },
  totalWorkers: { type: Number, default: 0 },
  plannedQty: { type: Number, default: 0 },
  goodQty: { type: Number, default: 0 },
  defectsQty: { type: Number, default: 0 },
  scrapQty: { type: Number, default: 0 },
  productionVolume: { type: Number, default: 0 },
});
monthlySummarySchema.index({ month: 1, workshop: 1 }, { unique: true });

export async function importMonthlySummary(filePath, overrideMonth) {
  const resolvedPath = filePath || path.resolve(__dirname, "../data/tableau3.xlsx");

  const wb = XLSX.readFile(resolvedPath);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1");
  const month = overrideMonth || detectMonth(wb);

  const records = [];

  for (const section of WORKSHOP_SECTIONS) {
    const rawName = cellVal(sheet, section.nameRow, section.nameCol);
    const workshop = extractWorkshopName(rawName);
    if (!workshop) continue;

    const summary = {
      month,
      workshop,
      workshopFullName: String(rawName).trim(),
      workstationCount: 0,
      totalWorkers: 0,
      plannedQty: 0,
      goodQty: 0,
      defectsQty: 0,
      scrapQty: 0,
      productionVolume: 0,
    };

    for (let r = section.dataStartRow; r <= range.e.r; r++) {
      const wsName = cellVal(sheet, r, section.cols.workstation);
      const good = toNum(cellVal(sheet, r, section.cols.goodQty));
      const planned = toNum(cellVal(sheet, r, section.cols.plannedQty));
      if (!wsName && good === 0 && planned === 0) continue;

      summary.workstationCount++;
      summary.totalWorkers += toNum(cellVal(sheet, r, section.cols.workers));
      summary.plannedQty += planned;
      summary.goodQty += good;
      summary.defectsQty += toNum(cellVal(sheet, r, section.cols.defectsQty));
      summary.scrapQty += toNum(cellVal(sheet, r, section.cols.scrapQty));
    }

    summary.productionVolume = summary.goodQty + summary.defectsQty + summary.scrapQty;
    records.push(summary);
  }

  if (records.length === 0) {
    return { ok: true, message: "No workshop data found", inserted: 0, updated: 0, records: [] };
  }

  let MonthlySummary;
  try {
    MonthlySummary = mongoose.model("ProductionMonthlySummary");
  } catch {
    MonthlySummary = mongoose.model("ProductionMonthlySummary", monthlySummarySchema, "production_monthly_summary");
  }

  const ops = records.map((r) => ({
    updateOne: {
      filter: { month: r.month, workshop: r.workshop },
      update: { $set: r },
      upsert: true,
    },
  }));

  const result = await MonthlySummary.bulkWrite(ops);

  return {
    ok: true,
    month,
    rawWorkshops: records.length,
    inserted: result.upsertedCount,
    updated: result.modifiedCount,
    records: records.map((r) => ({
      workshop: r.workshop,
      workshopFullName: r.workshopFullName,
      workstationCount: r.workstationCount,
      totalWorkers: r.totalWorkers,
      plannedQty: r.plannedQty,
      goodQty: r.goodQty,
      defectsQty: r.defectsQty,
      scrapQty: r.scrapQty,
      productionVolume: r.productionVolume,
    })),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!MONGODB_URI) { console.error("MONGODB_URI not set"); process.exit(1); }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log("[MonthlySummary] Connected to MongoDB");
  const result = await importMonthlySummary(process.argv[2], process.argv[3]);
  console.log("[MonthlySummary] Result:", JSON.stringify(result, null, 2));
  await mongoose.disconnect();
}
