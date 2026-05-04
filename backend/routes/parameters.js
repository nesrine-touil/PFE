import { Router } from "express";
import { requireAuth } from "../middlewares/auth.js";
import Parameter from "../models/Parameter.js";

const router = Router();

// ── GET /api/parameters ───────────────────────────────────────────────────────
router.get("/parameters", requireAuth, async (req, res) => {
  try {
    const { category } = req.query;
    const filter = category ? { category } : {};
    const params = await Parameter.find(filter).sort({ category: 1, name: 1 });
    res.json({ ok: true, parameters: params });
  } catch (err) {
    console.error("[Parameters] GET error:", err);
    res.status(500).json({ ok: false, error: "Erreur lors du chargement des paramètres." });
  }
});

// ── POST /api/parameters ──────────────────────────────────────────────────────
router.post("/parameters", requireAuth, async (req, res) => {
  try {
    const { name, label, value1, value2, unit, category } = req.body || {};
    if (!name || String(name).trim() === "") {
      return res.status(400).json({ ok: false, error: "Le nom du paramètre est requis." });
    }

    const exists = await Parameter.findOne({ name: name.trim() });
    if (exists) {
      return res.status(409).json({ ok: false, error: `Un paramètre nommé "${name.trim()}" existe déjà.` });
    }

    const param = await Parameter.create({
      name: name.trim(),
      label: label?.trim() || "",
      value1: value1 ?? "",
      value2: value2 ?? "",
      unit: unit?.trim() || "",
      category: category?.trim() || "general",
    });

    res.status(201).json({ ok: true, parameter: param });
  } catch (err) {
    console.error("[Parameters] POST error:", err);
    res.status(500).json({ ok: false, error: "Erreur lors de la création du paramètre." });
  }
});

// ── PUT /api/parameters/:id ───────────────────────────────────────────────────
router.put("/parameters/:id", requireAuth, async (req, res) => {
  try {
    const { name, label, value1, value2, unit, category } = req.body || {};
    if (!name || String(name).trim() === "") {
      return res.status(400).json({ ok: false, error: "Le nom du paramètre est requis." });
    }

    const duplicate = await Parameter.findOne({ name: name.trim(), _id: { $ne: req.params.id } });
    if (duplicate) {
      return res.status(409).json({ ok: false, error: `Un paramètre nommé "${name.trim()}" existe déjà.` });
    }

    const param = await Parameter.findByIdAndUpdate(
      req.params.id,
      {
        name: name.trim(),
        label: label?.trim() || "",
        value1: value1 ?? "",
        value2: value2 ?? "",
        unit: unit?.trim() || "",
        category: category?.trim() || "general",
        updatedAt: new Date(),
      },
      { new: true, runValidators: true }
    );

    if (!param) {
      return res.status(404).json({ ok: false, error: "Paramètre introuvable." });
    }

    res.json({ ok: true, parameter: param });
  } catch (err) {
    console.error("[Parameters] PUT error:", err);
    res.status(500).json({ ok: false, error: "Erreur lors de la mise à jour du paramètre." });
  }
});

// ── DELETE /api/parameters/:id ────────────────────────────────────────────────
router.delete("/parameters/:id", requireAuth, async (req, res) => {
  try {
    const param = await Parameter.findByIdAndDelete(req.params.id);
    if (!param) {
      return res.status(404).json({ ok: false, error: "Paramètre introuvable." });
    }
    res.json({ ok: true, message: "Paramètre supprimé." });
  } catch (err) {
    console.error("[Parameters] DELETE error:", err);
    res.status(500).json({ ok: false, error: "Erreur lors de la suppression du paramètre." });
  }
});

export default router;
