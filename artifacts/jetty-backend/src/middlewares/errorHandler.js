export function notFoundHandler(req, res) {
  res.status(404).json({ ok: false, error: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(err, req, res, _next) {
  console.error("Unhandled error:", err);
  res.status(err.status || 500).json({ ok: false, error: err.message || "Internal server error" });
}
