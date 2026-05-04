import mongoose from "mongoose";

const adminUserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  email: { type: String, default: "" },
  role: { type: String, default: "admin" },
  updatedAt: { type: Date, default: Date.now },
});

adminUserSchema.pre("save", function () {
  this.updatedAt = new Date();
});

const AdminUser = mongoose.model("AdminUser", adminUserSchema);
export default AdminUser;
