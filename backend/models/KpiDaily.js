import mongoose from "mongoose";

const kpiDailySchema = new mongoose.Schema({
  date: {
    type: String,
    required: true,
    index: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"],
  },
  workUnit: {
    type: String,
    required: true,
    index: true,
    trim: true,
  },
  production: {
    type: Number,
    default: 0,
  },
  goodQty: {
    type: Number,
    default: 0,
  },
  rendement: {
    type: Number,
    default: null,
  },
  quality: {
    type: Number,
    default: null,
  },
  oee: {
    type: Number,
    default: null,
  },
  statusColor: {
    type: String,
    enum: {
      values: ["green", "orange", "red"],
      message: "statusColor must be green, orange, or red",
    },
    default: "green",
  },
});

kpiDailySchema.index({ date: 1, workUnit: 1 }, { unique: true });

export default mongoose.model("KpiDaily", kpiDailySchema, "kpis_daily");
