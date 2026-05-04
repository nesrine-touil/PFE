import mongoose from "mongoose";

const parameterSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  label: { type: String, default: "" },
  value1: { type: mongoose.Schema.Types.Mixed, default: "" },
  value2: { type: mongoose.Schema.Types.Mixed, default: "" },
  unit: { type: String, default: "" },
  category: { type: String, default: "general", trim: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

parameterSchema.pre("save", function () {
  this.updatedAt = new Date();
});

const Parameter = mongoose.model("Parameter", parameterSchema);
export default Parameter;
