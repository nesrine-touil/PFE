import mongoose from "mongoose";

const alertSchema = new mongoose.Schema({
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
  type: {
    type: String,
    required: true,
    trim: true,
  },
  level: {
    type: String,
    required: true,
    enum: {
      values: ["orange", "red"],
      message: "level must be orange or red",
    },
  },
  message: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

alertSchema.index({ date: 1, workUnit: 1 });

export default mongoose.model("Alert", alertSchema, "alerts");
