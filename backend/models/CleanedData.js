import mongoose from "mongoose";

const cleanedDataSchema = new mongoose.Schema(
  {
    source: { type: String, default: "oracle" },
    batchId: { type: String, required: true, unique: true },
    importedAt: { type: Date, default: Date.now },
    recordCount: { type: Number, default: 0 },
    records: { type: mongoose.Schema.Types.Mixed, default: [] },
  },
  { collection: "cleaned_data" }
);

const CleanedData = mongoose.model("CleanedData", cleanedDataSchema);
export default CleanedData;
