import { Router } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import nodemailer from "nodemailer";
import AdminUser from "../models/AdminUser.js";
import PasswordResetToken from "../models/PasswordResetToken.js";

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "jetty-default-secret-dev-only";
const TOKEN_EXPIRY = "8h";
const RESET_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

// ── Bootstrap: get or create the AdminUser from env vars ──────────────────────
async function getOrBootstrapAdmin() {
  let admin = await AdminUser.findOne({ role: "admin" });
  if (!admin) {
    const plainPass = process.env.ADMIN_PASS || "admin123";
    const hash = await bcrypt.hash(plainPass, 10);
    admin = await AdminUser.create({
      username: process.env.ADMIN_USER || "admin",
      passwordHash: hash,
      email: process.env.ADMIN_EMAIL || "",
      role: "admin",
    });
  }
  return admin;
}

// ── Send reset email (or log link in dev mode) ────────────────────────────────
async function sendResetEmail(toEmail, resetLink) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user || "noreply@jetty.local";

  if (!host || !user || !pass) {
    console.log(`[Auth] Dev mode — reset link: ${resetLink}`);
    return { devMode: true, resetLink };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: "JETTY — Réinitialisation de mot de passe",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px">
        <h2 style="color:#4f46e5">JETTY Production Control</h2>
        <p>Une demande de réinitialisation de mot de passe a été faite pour votre compte.</p>
        <p>Cliquez sur le lien ci-dessous. <strong>Ce lien expire dans 5 minutes.</strong></p>
        <a href="${resetLink}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#4f46e5;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">
          Réinitialiser mon mot de passe
        </a>
        <p style="color:#6b7280;font-size:12px">Si vous n'avez pas fait cette demande, ignorez cet email.</p>
      </div>`,
  });

  return { devMode: false };
}

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post("/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ ok: false, error: "Identifiant et mot de passe requis." });
    }

    const admin = await getOrBootstrapAdmin();

    if (username !== admin.username) {
      return res.status(401).json({ ok: false, error: "Identifiants invalides." });
    }

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      return res.status(401).json({ ok: false, error: "Identifiants invalides." });
    }

    const token = jwt.sign(
      { username: admin.username, role: admin.role },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRY }
    );

    res.json({ ok: true, token, user: { username: admin.username, role: admin.role }, expiresIn: TOKEN_EXPIRY });
  } catch (err) {
    console.error("[Auth] Login error:", err);
    res.status(500).json({ ok: false, error: "Erreur serveur." });
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────
router.get("/auth/me", (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ ok: false, error: "Non authentifié." });
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET);
    res.json({ ok: true, user: { username: payload.username, role: payload.role } });
  } catch {
    res.status(401).json({ ok: false, error: "Token invalide ou expiré." });
  }
});

// ── POST /api/auth/forgot-password ────────────────────────────────────────────
router.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || !email.includes("@")) {
      return res.status(400).json({ ok: false, error: "Adresse email invalide." });
    }

    const admin = await getOrBootstrapAdmin();

    // Always respond with success to avoid user enumeration
    if (!admin.email || admin.email.toLowerCase() !== email.toLowerCase()) {
      return res.json({ ok: true, message: "Si cet email correspond à un compte, un lien de réinitialisation a été envoyé." });
    }

    // Invalidate any existing tokens
    await PasswordResetToken.deleteMany({ username: admin.username });

    // Generate token
    const rawToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + RESET_EXPIRY_MS);
    await PasswordResetToken.create({ token: rawToken, username: admin.username, expiresAt });

    const frontendBase = process.env.FRONTEND_URL || (req.headers.origin || "http://localhost:3000");
    const resetLink = `${frontendBase}/reset-password/${rawToken}`;

    const result = await sendResetEmail(email, resetLink);

    const response = { ok: true, message: "Si cet email correspond à un compte, un lien de réinitialisation a été envoyé." };
    if (result.devMode) {
      response.devMode = true;
      response.resetLink = resetLink;
      response.note = "Mode développement : aucun serveur SMTP configuré.";
    }

    res.json(response);
  } catch (err) {
    console.error("[Auth] Forgot-password error:", err);
    res.status(500).json({ ok: false, error: "Erreur serveur." });
  }
});

// ── GET /api/auth/reset-password/:token ── validate token ─────────────────────
router.get("/auth/reset-password/:token", async (req, res) => {
  try {
    const { token } = req.params;
    const record = await PasswordResetToken.findOne({ token, used: false });

    if (!record) {
      return res.status(404).json({ ok: false, error: "Lien invalide ou déjà utilisé." });
    }
    if (new Date() > record.expiresAt) {
      await PasswordResetToken.deleteOne({ _id: record._id });
      return res.status(410).json({ ok: false, error: "Ce lien a expiré (5 minutes). Veuillez faire une nouvelle demande." });
    }

    const remaining = Math.max(0, Math.round((record.expiresAt - Date.now()) / 1000));
    res.json({ ok: true, valid: true, expiresInSeconds: remaining });
  } catch (err) {
    console.error("[Auth] Validate-token error:", err);
    res.status(500).json({ ok: false, error: "Erreur serveur." });
  }
});

// ── POST /api/auth/reset-password/:token ── set new password ──────────────────
router.post("/auth/reset-password/:token", async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body || {};

    if (!password || password.length < 6) {
      return res.status(400).json({ ok: false, error: "Le mot de passe doit contenir au moins 6 caractères." });
    }

    const record = await PasswordResetToken.findOne({ token, used: false });
    if (!record) {
      return res.status(404).json({ ok: false, error: "Lien invalide ou déjà utilisé." });
    }
    if (new Date() > record.expiresAt) {
      await PasswordResetToken.deleteOne({ _id: record._id });
      return res.status(410).json({ ok: false, error: "Ce lien a expiré. Veuillez faire une nouvelle demande." });
    }

    const admin = await AdminUser.findOne({ username: record.username });
    if (!admin) {
      return res.status(404).json({ ok: false, error: "Utilisateur introuvable." });
    }

    admin.passwordHash = await bcrypt.hash(password, 10);
    await admin.save();

    record.used = true;
    await record.save();

    res.json({ ok: true, message: "Mot de passe mis à jour avec succès. Vous pouvez maintenant vous connecter." });
  } catch (err) {
    console.error("[Auth] Reset-password error:", err);
    res.status(500).json({ ok: false, error: "Erreur serveur." });
  }
});

// ── POST /api/auth/update-email ── update admin email ─────────────────────────
router.post("/auth/update-email", async (req, res) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ ok: false, error: "Non authentifié." });
  }
  try {
    jwt.verify(header.slice(7), JWT_SECRET);
  } catch {
    return res.status(401).json({ ok: false, error: "Token invalide." });
  }

  const { email } = req.body || {};
  if (!email || !email.includes("@")) {
    return res.status(400).json({ ok: false, error: "Email invalide." });
  }

  try {
    const admin = await getOrBootstrapAdmin();
    admin.email = email.toLowerCase().trim();
    await admin.save();
    res.json({ ok: true, message: "Email mis à jour." });
  } catch (err) {
    console.error("[Auth] Update-email error:", err);
    res.status(500).json({ ok: false, error: "Erreur serveur." });
  }
});

export default router;
