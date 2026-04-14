import { Router } from "express";
import jwt from "jsonwebtoken";

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "jetty-default-secret-dev-only";
const TOKEN_EXPIRY = "8h";

router.post("/auth/login", (req, res) => {
  const { username, password } = req.body || {};

  const adminUser = process.env.ADMIN_USER || "admin";
  const adminPass = process.env.ADMIN_PASS || "admin123";

  if (!username || !password) {
    return res.status(400).json({ ok: false, error: "Username and password are required." });
  }

  if (username !== adminUser || password !== adminPass) {
    return res.status(401).json({ ok: false, error: "Invalid credentials." });
  }

  const token = jwt.sign({ username, role: "admin" }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });

  res.json({
    ok: true,
    token,
    user: { username, role: "admin" },
    expiresIn: TOKEN_EXPIRY,
  });
});

router.get("/auth/me", (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ ok: false, error: "Not authenticated." });
  }

  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET);
    res.json({ ok: true, user: { username: payload.username, role: payload.role } });
  } catch (err) {
    return res.status(401).json({ ok: false, error: "Invalid or expired token." });
  }
});

export default router;
