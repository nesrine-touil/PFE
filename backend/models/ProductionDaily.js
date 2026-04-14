import mongoose from "mongoose";

const productionDailySchema = new mongoose.Schema({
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
  goodQty: {
    type: Number,
    required: true,
    min: [0, "goodQty cannot be negative"],
  },
  defectsQty: {
    type: Number,
    default: 0,
    min: [0, "defectsQty cannot be negative"],
  },
  scrapQty: {
    type: Number,
    default: 0,
    min: [0, "scrapQty cannot be negative"],
  },
  workSeconds: {
    type: Number,
    default: 0,
    min: [0, "workSeconds cannot be negative"],
  },
  theoreticalSeconds: {
    type: Number,
    default: 0,
    min: [0, "theoreticalSeconds cannot be negative"],
  },
});

productionDailySchema.index({ date: 1, workUnit: 1 }, { unique: true });

export default mongoose.model("ProductionDaily", productionDailySchema, "production_daily");
