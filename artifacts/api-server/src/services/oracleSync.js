import oracledb from "oracledb";
import { getOraclePool, isOracleConnected } from "../config/oracle.js";
import { isDbConnected } from "../config/db.js";
import ProductionDaily from "../models/ProductionDaily.js";

const EXPECTED_COLUMNS = {
  collectionTime: "Collection time",
  workUnit: "Work unit name",
  goodQty: "Good product quantity",
  defectsQty: "Number of defective products",
  scrapQty: "Scrap quantity",
  workSeconds: "Work hours (seconds)",
  theoreticalPerPiece: "Theoretical working time of the workpiece",
};

let lastSyncResult = null;

export function getLastSyncResult() {
  return lastSyncResult;
}

export function cleanHeader(raw) {
  return String(raw).replace(/<[^>]+>/g, "").trim();
}

function formatDateYMD(dt) {
  if (typeof dt === "string") {
    const m = dt.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  }
  const d = new Date(dt);
  if (isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

function buildColumnLookup(rawColumnNames) {
  const lookup = {};
  for (const raw of rawColumnNames) {
    const clean = cleanHeader(raw);
    lookup[clean] = raw;
  }
  return lookup;
}

function findColumn(lookup, expectedName) {
  if (lookup[expectedName]) return lookup[expectedName];
  const lower = expectedName.toLowerCase();
  for (const [clean, raw] of Object.entries(lookup)) {
    if (clean.toLowerCase() === lower) return raw;
  }
  return null;
}

export async function syncOracleToMongo(fromDate, toDate) {
  if (!isOracleConnected()) {
    throw new Error("Oracle is not connected. Set ORACLE_USER, ORACLE_PASSWORD, ORACLE_CONNECT_STRING.");
  }
  if (!isDbConnected()) {
    throw new Error("MongoDB is not connected. Set MONGODB_URI.");
  }

  const tableName = process.env.ORACLE_TABLE || "PRODUCTION_DATA";

  console.log(`[Sync] Fetching Oracle data from ${fromDate} to ${toDate} ...`);
  console.log(`[Sync] Table: ${tableName}`);

  const pool = getOraclePool();
  let connection;
  try {
    connection = await pool.getConnection();

    const colResult = await connection.execute(
      `SELECT * FROM "${tableName}" WHERE ROWNUM = 0`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    const rawColNames = colResult.metaData.map((m) => m.name);
    console.log(`[Sync] Oracle columns found: ${rawColNames.length}`);

    const lookup = buildColumnLookup(rawColNames);
    console.log("[Sync] Cleaned column names:", Object.keys(lookup).join(", "));

    const colTime = findColumn(lookup, EXPECTED_COLUMNS.collectionTime);
    const colWU = findColumn(lookup, EXPECTED_COLUMNS.workUnit);
    const colGood = findColumn(lookup, EXPECTED_COLUMNS.goodQty);
    const colDefects = findColumn(lookup, EXPECTED_COLUMNS.defectsQty);
    const colScrap = findColumn(lookup, EXPECTED_COLUMNS.scrapQty);
    const colWork = findColumn(lookup, EXPECTED_COLUMNS.workSeconds);
    const colTheo = findColumn(lookup, EXPECTED_COLUMNS.theoreticalPerPiece);

    const missing = [];
    if (!colTime) missing.push(EXPECTED_COLUMNS.collectionTime);
    if (!colWU) missing.push(EXPECTED_COLUMNS.workUnit);
    if (!colGood) missing.push(EXPECTED_COLUMNS.goodQty);
    if (missing.length > 0) {
      throw new Error(`Missing required Oracle columns: ${missing.join(", ")}. Available: ${Object.keys(lookup).join(", ")}`);
    }

    const q = (c) => `"${c}"`;
    const sql = `
      SELECT
        ${q(colTime)} AS COL_TIME,
        ${q(colWU)} AS COL_WU,
        ${colGood ? `${q(colGood)}` : "0"} AS COL_GOOD,
        ${colDefects ? `${q(colDefects)}` : "0"} AS COL_DEFECTS,
        ${colScrap ? `${q(colScrap)}` : "0"} AS COL_SCRAP,
        ${colWork ? `${q(colWork)}` : "0"} AS COL_WORK,
        ${colTheo ? `${q(colTheo)}` : "0"} AS COL_THEO
      FROM "${tableName}"
      WHERE ${q(colTime)} IS NOT NULL
    `;

    const result = await connection.execute(sql, [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });

    const rawRows = result.rows;
    console.log(`[Sync] Oracle raw rows fetched: ${rawRows.length}`);

    const grouped = {};
    let filteredCount = 0;

    for (const row of rawRows) {
      const dateStr = formatDateYMD(row.COL_TIME);
      if (!dateStr) continue;
      if (dateStr < fromDate || dateStr > toDate) continue;
      filteredCount++;

      const wu = cleanHeader(String(row.COL_WU || "")).trim();
      const key = `${dateStr}|${wu}`;

      if (!grouped[key]) {
        grouped[key] = { date: dateStr, workUnit: wu, goodQty: 0, defectsQty: 0, scrapQty: 0, workSeconds: 0, theoreticalSeconds: 0 };
      }

      const good = Number(row.COL_GOOD) || 0;
      const theo = Number(row.COL_THEO) || 0;

      grouped[key].goodQty += good;
      grouped[key].defectsQty += Number(row.COL_DEFECTS) || 0;
      grouped[key].scrapQty += Number(row.COL_SCRAP) || 0;
      grouped[key].workSeconds += Number(row.COL_WORK) || 0;
      grouped[key].theoreticalSeconds += theo * good;
    }

    const docs = Object.values(grouped);
    console.log(`[Sync] Rows in date range: ${filteredCount}`);
    console.log(`[Sync] Records aggregated (date+workUnit groups): ${docs.length}`);

    if (docs.length === 0) {
      lastSyncResult = {
        oracleRowsFetched: rawRows.length,
        rowsInDateRange: 0,
        recordsAggregated: 0,
        mongoInserted: 0,
        mongoModified: 0,
        lastSyncTime: new Date().toISOString(),
        sampleRecord: null,
        error: null,
      };
      return lastSyncResult;
    }

    console.log("[Sync] Sample transformed record:", JSON.stringify(docs[0], null, 2));

    const bulkOps = docs.map((doc) => ({
      updateOne: {
        filter: { date: doc.date, workUnit: doc.workUnit },
        update: { $set: doc },
        upsert: true,
      },
    }));

    const bulkResult = await ProductionDaily.bulkWrite(bulkOps, { ordered: false });
    const inserted = bulkResult.upsertedCount || 0;
    const modified = bulkResult.modifiedCount || 0;

    console.log(`[Sync] MongoDB bulkWrite: ${inserted} inserted, ${modified} modified`);

    lastSyncResult = {
      oracleRowsFetched: rawRows.length,
      rowsInDateRange: filteredCount,
      recordsAggregated: docs.length,
      mongoInserted: inserted,
      mongoModified: modified,
      lastSyncTime: new Date().toISOString(),
      sampleRecord: docs[0],
      error: null,
    };

    return lastSyncResult;
  } catch (err) {
    console.error(`[Sync] Error: ${err.message}`);
    lastSyncResult = {
      oracleRowsFetched: 0,
      rowsInDateRange: 0,
      recordsAggregated: 0,
      mongoInserted: 0,
      mongoModified: 0,
      lastSyncTime: new Date().toISOString(),
      sampleRecord: null,
      error: err.message,
    };
    throw err;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch {
      }
    }
  }
}
