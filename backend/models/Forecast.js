import mongoose from "mongoose";

const forecastSchema = new mongoose.Schema({
  forecastForDate: {
    type: String,
    required: true,
    index: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, "forecastForDate must be YYYY-MM-DD"],
  },
  workUnit: {
    type: String,
    required: true,
    index: true,
    trim: true,
  },
  yhat: {
    type: Number,
    required: true,
  },
  yhatLower: {
    type: Number,
    required: true,
  },
  yhatUpper: {
    type: Number,
    required: true,
  },
  modelVersion: {
    type: String,
    default: "1.0.0",
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

forecastSchema.index({ forecastForDate: 1, workUnit: 1 }, { unique: true });

export default mongoose.model("Forecast", forecastSchema, "forecasts");
