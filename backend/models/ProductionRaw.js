import mongoose from "mongoose";

const productionRawSchema = new mongoose.Schema({
  date: {
    type: String,
    required: true,
    index: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"],
  },
  collectionTime: {
    type: String,
    default: "",
  },
  workCenter: {
    type: String,
    required: true,
    index: true,
    trim: true,
  },
  workCenterName: {
    type: String,
    default: "",
    trim: true,
  },
  workUnit: {
    type: String,
    default: "",
    trim: true,
    index: true,
  },
  operator: {
    type: String,
    default: "",
    trim: true,
    index: true,
  },
  goodQty: {
    type: Number,
    default: 0,
    min: 0,
  },
  defectsQty: {
    type: Number,
    default: 0,
    min: 0,
  },
  scrapQty: {
    type: Number,
    default: 0,
    min: 0,
  },
  targetQty: {
    type: Number,
    default: 0,
    min: 0,
  },
  workSeconds: {
    type: Number,
    default: 0,
    min: 0,
  },
  theoreticalSeconds: {
    type: Number,
    default: 0,
    min: 0,
  },
  defectRate: {
    type: Number,
    default: 0,
  },
  executionOrderNumber: {
    type: String,
    default: "",
  },
  orderNumber: {
    type: String,
    default: "",
  },
  productCode: {
    type: String,
    default: "",
  },
  processName: {
    type: String,
    default: "",
  },
  teamName: {
    type: String,
    default: "",
  },
  operationType: {
    type: String,
    default: "",
  },
});

productionRawSchema.index({ date: 1, workCenter: 1, operator: 1 });
productionRawSchema.index({ date: 1, workUnit: 1 });

export default mongoose.model("ProductionRaw", productionRawSchema, "production_raw");
