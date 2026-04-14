import { Router } from "express";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import ProductionDaily from "../models/ProductionDaily.js";
import KpiDaily from "../models/KpiDaily.js";
import Alert from "../models/Alert.js";
import { requireAuth } from "../middlewares/auth.js";
import { isDbConnected } from "../config/db.js";

const router = Router();

async function gatherData(date) {
  if (!isDbConnected()) {
    return { date, production: [], kpis: [], alerts: [], totals: { goodQty: 0, defectsQty: 0, scrapQty: 0, productionTotal: 0 } };
  }

  const [production, kpis, alerts] = await Promise.all([
    ProductionDaily.find({ date }).sort({ workUnit: 1 }).lean(),
    KpiDaily.find({ date }).sort({ workUnit: 1 }).lean(),
    Alert.find({ date }).sort({ level: 1, workUnit: 1 }).lean(),
  ]);

  const totals = production.reduce(
    (acc, r) => {
      acc.goodQty += r.goodQty || 0;
      acc.defectsQty += r.defectsQty || 0;
      acc.scrapQty += r.scrapQty || 0;
      acc.productionTotal += (r.goodQty || 0) + (r.defectsQty || 0) + (r.scrapQty || 0);
      return acc;
    },
    { goodQty: 0, defectsQty: 0, scrapQty: 0, productionTotal: 0 }
  );

  return { date, production, kpis, alerts, totals };
}

router.get("/export/excel", requireAuth, async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const data = await gatherData(date);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "JETTY Production";
    workbook.created = new Date();

    const prodSheet = workbook.addWorksheet("Production");
    prodSheet.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Work Unit", key: "workUnit", width: 20 },
      { header: "Good Qty", key: "goodQty", width: 12 },
      { header: "Defects", key: "defectsQty", width: 12 },
      { header: "Scrap", key: "scrapQty", width: 12 },
      { header: "Total", key: "total", width: 12 },
      { header: "Work Seconds", key: "workSeconds", width: 14 },
    ];

    prodSheet.getRow(1).font = { bold: true };
    prodSheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E293B" },
    };
    prodSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

    for (const r of data.production) {
      prodSheet.addRow({
        date: r.date,
        workUnit: r.workUnit,
        goodQty: r.goodQty,
        defectsQty: r.defectsQty,
        scrapQty: r.scrapQty,
        total: (r.goodQty || 0) + (r.defectsQty || 0) + (r.scrapQty || 0),
        workSeconds: r.workSeconds,
      });
    }

    prodSheet.addRow({});
    const totalsRow = prodSheet.addRow({
      date: "",
      workUnit: "TOTAL",
      goodQty: data.totals.goodQty,
      defectsQty: data.totals.defectsQty,
      scrapQty: data.totals.scrapQty,
      total: data.totals.productionTotal,
      workSeconds: "",
    });
    totalsRow.font = { bold: true };

    if (data.kpis.length > 0) {
      const kpiSheet = workbook.addWorksheet("KPIs");
      kpiSheet.columns = [
        { header: "Date", key: "date", width: 14 },
        { header: "Work Unit", key: "workUnit", width: 20 },
        { header: "Production", key: "production", width: 14 },
        { header: "Rendement (%)", key: "rendement", width: 14 },
        { header: "Quality (%)", key: "quality", width: 14 },
        { header: "OEE (%)", key: "oee", width: 14 },
        { header: "Status", key: "statusColor", width: 12 },
      ];

      kpiSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      kpiSheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E293B" },
      };

      for (const k of data.kpis) {
        kpiSheet.addRow({
          date: k.date,
          workUnit: k.workUnit,
          production: k.production,
          rendement: k.rendement,
          quality: k.quality,
          oee: k.oee,
          statusColor: k.statusColor,
        });
      }
    }

    if (data.alerts.length > 0) {
      const alertSheet = workbook.addWorksheet("Alerts");
      alertSheet.columns = [
        { header: "Date", key: "date", width: 14 },
        { header: "Work Unit", key: "workUnit", width: 20 },
        { header: "Type", key: "type", width: 22 },
        { header: "Level", key: "level", width: 10 },
        { header: "Message", key: "message", width: 60 },
      ];

      alertSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      alertSheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E293B" },
      };

      for (const a of data.alerts) {
        const row = alertSheet.addRow({
          date: a.date,
          workUnit: a.workUnit,
          type: a.type,
          level: a.level,
          message: a.message,
        });
        if (a.level === "red") {
          row.getCell("level").font = { color: { argb: "FFDC2626" }, bold: true };
        } else if (a.level === "orange") {
          row.getCell("level").font = { color: { argb: "FFF97316" }, bold: true };
        }
      }
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=JETTY_Production_${date}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Excel export error:", err);
    res.status(500).json({ ok: false, error: "Excel export failed: " + err.message });
  }
});

router.get("/export/pdf", requireAuth, async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const data = await gatherData(date);

    const doc = new PDFDocument({ margin: 50, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=JETTY_Production_${date}.pdf`
    );
    doc.pipe(res);

    doc
      .fontSize(20)
      .fillColor("#1E293B")
      .text("JETTY Production Report", { align: "center" });
    doc.moveDown(0.3);
    doc.fontSize(12).fillColor("#64748B").text(`Date: ${date}`, { align: "center" });
    doc.moveDown(0.5);

    doc
      .moveTo(50, doc.y)
      .lineTo(545, doc.y)
      .strokeColor("#CBD5E1")
      .stroke();
    doc.moveDown(1);

    doc.fontSize(14).fillColor("#1E293B").text("Production Summary");
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor("#334155");
    doc.text(`Total Production: ${data.totals.productionTotal.toLocaleString()} units`);
    doc.text(`Good Qty: ${data.totals.goodQty.toLocaleString()}`);
    doc.text(`Defects: ${data.totals.defectsQty.toLocaleString()}`);
    doc.text(`Scrap: ${data.totals.scrapQty.toLocaleString()}`);
    if (data.totals.productionTotal > 0) {
      const quality = ((data.totals.goodQty / data.totals.productionTotal) * 100).toFixed(1);
      doc.text(`Quality Rate: ${quality}%`);
    }
    doc.moveDown(1);

    if (data.production.length > 0) {
      doc.fontSize(14).fillColor("#1E293B").text("Production by Work Unit");
      doc.moveDown(0.5);

      const tableTop = doc.y;
      const colWidths = [130, 80, 80, 80, 80];
      const headers = ["Work Unit", "Good", "Defects", "Scrap", "Total"];
      let x = 50;

      doc.fontSize(9).fillColor("#FFFFFF");
      doc.rect(50, tableTop, 450, 18).fill("#1E293B");
      headers.forEach((h, i) => {
        doc.fillColor("#FFFFFF").text(h, x + 4, tableTop + 4, { width: colWidths[i] - 8 });
        x += colWidths[i];
      });

      let y = tableTop + 20;
      doc.fillColor("#334155").fontSize(9);

      for (const r of data.production) {
        if (y > 740) {
          doc.addPage();
          y = 50;
        }

        if ((data.production.indexOf(r) % 2) === 0) {
          doc.rect(50, y - 2, 450, 16).fill("#F8FAFC");
          doc.fillColor("#334155");
        }

        x = 50;
        const total = (r.goodQty || 0) + (r.defectsQty || 0) + (r.scrapQty || 0);
        const vals = [r.workUnit, r.goodQty, r.defectsQty, r.scrapQty, total];
        vals.forEach((v, i) => {
          doc.text(String(v ?? ""), x + 4, y, { width: colWidths[i] - 8 });
          x += colWidths[i];
        });
        y += 16;
      }
      doc.y = y;
      doc.moveDown(1);
    }

    if (data.alerts.length > 0) {
      if (doc.y > 650) doc.addPage();
      doc.fontSize(14).fillColor("#1E293B").text("Alerts");
      doc.moveDown(0.5);

      for (const a of data.alerts) {
        if (doc.y > 740) doc.addPage();
        const levelColor = a.level === "red" ? "#DC2626" : "#F97316";
        doc
          .fontSize(9)
          .fillColor(levelColor)
          .text(`[${a.level.toUpperCase()}] `, { continued: true })
          .fillColor("#334155")
          .text(a.message);
        doc.moveDown(0.3);
      }
    }

    doc.moveDown(2);
    doc
      .fontSize(8)
      .fillColor("#94A3B8")
      .text(`Generated by JETTY Production System on ${new Date().toISOString()}`, {
        align: "center",
      });

    doc.end();
  } catch (err) {
    console.error("PDF export error:", err);
    res.status(500).json({ ok: false, error: "PDF export failed: " + err.message });
  }
});

export default router;
