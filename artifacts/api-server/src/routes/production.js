import { Router } from "express";
import multer from "multer";
import XLSX from "xlsx";
import ProductionDaily from "../models/ProductionDaily.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const allowed = [
      "text/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/octet-stream",
    ];
    if (
      allowed.includes(file.mimetype) ||
      file.originalname.match(/\.(csv|xlsx?|xls)$/i)
    ) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV and Excel files are accepted."));
    }
  },
});

function stripHtml(str) {
  if (typeof str !== "string") return str;
  return str.replace(/<[^>]*>/g, "").trim();
}

function normalizeKey(raw) {
  return stripHtml(raw).toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
}

const FIELD_MAP = {
  date: ["date", "jour", "day", "fecha"],
  workUnit: ["workunit", "work_unit", "unite", "unit", "ligne", "line", "poste", "code"],
  goodQty: ["goodqty", "good_qty", "good", "bonnes", "qty_good", "quantite_bonne", "quantite"],
  defectsQty: ["defectsqty", "defects_qty", "defects", "defauts", "qty_defects"],
  scrapQty: ["scrapqty", "scrap_qty", "scrap", "rebuts", "qty_scrap"],
  workSeconds: ["workseconds", "work_seconds", "temps_travail", "work_time"],
  theoreticalSeconds: ["theoreticalseconds", "theoretical_seconds", "temps_theorique", "theoretical_time"],
};

function mapColumns(headers) {
  const mapping = {};
  const normalized = headers.map(normalizeKey);
  for (const [field, aliases] of Object.entries(FIELD_MAP)) {
    const idx = normalized.findIndex((h) => aliases.includes(h));
    if (idx !== -1) mapping[field] = headers[idx];
  }
  return mapping;
}

function toDateString(val) {
  if (val == null || val === "") return null;
  if (typeof val === "number") {
    const d = XLSX.SSF.parse_date_code(val);
    if (d) {
      const mm = String(d.m).padStart(2, "0");
      const dd = String(d.d).padStart(2, "0");
      return `${d.y}-${mm}-${dd}`;
    }
  }
  const s = String(val).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  const euMatch = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (euMatch) return `${euMatch[3]}-${euMatch[2].padStart(2, "0")}-${euMatch[1].padStart(2, "0")}`;
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) return parsed.toISOString().split("T")[0];
  return null;
}

function toNum(val, fallback = 0) {
  if (val == null || val === "") return fallback;
  const n = Number(val);
  return isNaN(n) ? fallback : n;
}

router.post("/upload", requireAuth, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "No file uploaded. Use field name 'file'." });
    }
    const workbook = XLSX.read(req.file.buffer, { type: "buffer", cellDates: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return res.status(400).json({ ok: false, error: "Workbook has no sheets." });

    const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });
    if (rawRows.length === 0) return res.status(400).json({ ok: false, error: "Sheet is empty." });

    const rawHeaders = Object.keys(rawRows[0]);
    const colMap = mapColumns(rawHeaders);

    if (!colMap.date) {
      return res.status(400).json({ ok: false, error: "Could not find a 'date' column. Detected columns: " + rawHeaders.map(stripHtml).join(", ") });
    }
    if (!colMap.workUnit) {
      return res.status(400).json({ ok: false, error: "Could not find a 'workUnit' column. Detected columns: " + rawHeaders.map(stripHtml).join(", ") });
    }

    const ops = [];
    const skipped = [];
    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const dateStr = toDateString(row[colMap.date]);
      const workUnit = stripHtml(String(row[colMap.workUnit] || "")).trim();
      if (!dateStr) { skipped.push({ row: i + 2, reason: "invalid date" }); continue; }
      if (!workUnit) { skipped.push({ row: i + 2, reason: "empty workUnit" }); continue; }
      const doc = {
        date: dateStr, workUnit,
        goodQty: toNum(row[colMap.goodQty]),
        defectsQty: toNum(row[colMap.defectsQty]),
        scrapQty: toNum(row[colMap.scrapQty]),
        workSeconds: toNum(row[colMap.workSeconds]),
        theoreticalSeconds: toNum(row[colMap.theoreticalSeconds]),
      };
      ops.push({ updateOne: { filter: { date: doc.date, workUnit: doc.workUnit }, update: { $set: doc }, upsert: true } });
    }
    if (ops.length === 0) return res.status(400).json({ ok: false, error: "No valid rows found.", skipped });

    const result = await ProductionDaily.bulkWrite(ops, { ordered: false });
    res.json({
      ok: true, inserted: result.upsertedCount, updated: result.modifiedCount,
      matched: result.matchedCount, totalRows: rawRows.length, validRows: ops.length,
      skipped, mappedColumns: Object.fromEntries(Object.entries(colMap).map(([k, v]) => [k, stripHtml(v)])),
    });
  } catch (err) {
    if (err.message && err.message.includes("Only CSV and Excel")) {
      return res.status(400).json({ ok: false, error: err.message });
    }
    console.error("Upload error:", err);
    res.status(500).json({ ok: false, error: "Upload processing failed: " + err.message });
  }
});

router.get("/production", async (req, res) => {
  try {
    const filter = {};
    if (req.query.workUnit) filter.workUnit = req.query.workUnit;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = req.query.from;
      if (req.query.to) filter.date.$lte = req.query.to;
    } else if (req.query.date) {
      filter.date = req.query.date;
    }

    const sort = { date: -1, workUnit: 1 };
    const limit = Math.min(parseInt(req.query.limit) || 500, 5000);
    const skip = parseInt(req.query.skip) || 0;

    const [records, total] = await Promise.all([
      ProductionDaily.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      ProductionDaily.countDocuments(filter),
    ]);

    const enriched = records.map((r) => {
      const productionTotal = (r.goodQty || 0) + (r.defectsQty || 0) + (r.scrapQty || 0);
      const lossesQty = (r.defectsQty || 0) + (r.scrapQty || 0);
      const yieldPct = productionTotal > 0 ? Number(((r.goodQty / productionTotal) * 100).toFixed(2)) : 0;
      return { ...r, productionTotal, lossesQty, yieldPct };
    });

    const workUnits = await ProductionDaily.distinct("workUnit");

    res.json({ ok: true, total, count: enriched.length, skip, limit, workUnits, records: enriched });
  } catch (err) {
    console.error("Production query error:", err);
    res.status(500).json({ ok: false, error: "Query failed: " + err.message });
  }
});

router.post("/production", requireAuth, async (req, res) => {
  try {
    const { date, workUnit, goodQty, defectsQty, scrapQty, workSeconds, theoreticalSeconds } = req.body;
    if (!date || !workUnit) {
      return res.status(400).json({ ok: false, error: "date and workUnit are required." });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ ok: false, error: "date must be YYYY-MM-DD." });
    }
    const doc = await ProductionDaily.findOneAndUpdate(
      { date, workUnit },
      { $set: { date, workUnit, goodQty: toNum(goodQty), defectsQty: toNum(defectsQty), scrapQty: toNum(scrapQty), workSeconds: toNum(workSeconds), theoreticalSeconds: toNum(theoreticalSeconds) } },
      { upsert: true, new: true, runValidators: true }
    );
    res.json({ ok: true, record: doc });
  } catch (err) {
    console.error("Production create error:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.put("/production/:id", requireAuth, async (req, res) => {
  try {
    const updates = {};
    for (const key of ["date", "workUnit", "goodQty", "defectsQty", "scrapQty", "workSeconds", "theoreticalSeconds"]) {
      if (req.body[key] !== undefined) {
        updates[key] = ["goodQty", "defectsQty", "scrapQty", "workSeconds", "theoreticalSeconds"].includes(key)
          ? toNum(req.body[key])
          : req.body[key];
      }
    }
    if (updates.date && !/^\d{4}-\d{2}-\d{2}$/.test(updates.date)) {
      return res.status(400).json({ ok: false, error: "date must be YYYY-MM-DD." });
    }
    const doc = await ProductionDaily.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ ok: false, error: "Record not found." });
    res.json({ ok: true, record: doc });
  } catch (err) {
    console.error("Production update error:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete("/production/:id", requireAuth, async (req, res) => {
  try {
    const doc = await ProductionDaily.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ ok: false, error: "Record not found." });
    res.json({ ok: true, deleted: doc });
  } catch (err) {
    console.error("Production delete error:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;
