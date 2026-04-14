let pool = null;

export async function initOraclePool() {
  const user = process.env.ORACLE_USER;
  const password = process.env.ORACLE_PASSWORD;
  const connectString = process.env.ORACLE_CONNECT_STRING;

  if (!user || !password || !connectString) {
    console.log("[Oracle] No Oracle credentials found — sync disabled.");
    return null;
  }

  try {
    const oracledb = await import("oracledb").catch(() => null);
    if (!oracledb) {
      console.warn("[Oracle] oracledb module not available, skipping.");
      return null;
    }
    pool = await oracledb.default.createPool({ user, password, connectString, poolMin: 1, poolMax: 5 });
    console.log("[Oracle] Connection pool initialized.");
    return pool;
  } catch (err) {
    console.warn("[Oracle] Pool init failed:", err.message);
    return null;
  }
}

export function getOraclePool() {
  return pool;
}
