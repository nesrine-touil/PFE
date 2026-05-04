import express from "express";
import cors from "cors";
import healthRoutes from "./routes/health.js";
import itemRoutes from "./routes/items.js";
import aiRoutes from "./routes/ai.js";
import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import productionRoutes from "./routes/production.js";
import kpiRoutes from "./routes/kpis.js";
import exportRoutes from "./routes/exportRoutes.js";
import settingsRoutes from "./routes/settings.js";
import debugRoutes from "./routes/debug.js";
import syncRoutes from "./routes/sync.js";
import importRoutes from "./routes/import.js";
import forecastRoutes from "./routes/forecast.js";
import workUnitRoutes from "./routes/workUnits.js";
import seedRoutes from "./routes/seed.js";
import demoPipelineRoutes from "./routes/demoPipeline.js";
import parameterRoutes from "./routes/parameters.js";
import { notFoundHandler, errorHandler } from "./middlewares/errorHandler.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", healthRoutes);
app.use("/api", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", productionRoutes);
app.use("/api", kpiRoutes);
app.use("/api", exportRoutes);
app.use("/api", settingsRoutes);
app.use("/api", debugRoutes);
app.use("/api", syncRoutes);
app.use("/api", importRoutes);
app.use("/api", forecastRoutes);
app.use("/api", workUnitRoutes);
app.use("/api", seedRoutes);
app.use("/api", demoPipelineRoutes);
app.use("/api", parameterRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
