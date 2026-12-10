import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  recipientId: { type: String, required: true, index: true },
  recipientRole: { type: String, enum: ["student", "teacher", "admin", "superadmin"], required: true },
  type: { type: String, enum: ["material", "assignment", "submission", "feedback", "announcement"], default: "announcement" },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  link: { type: String, trim: true, maxlength: 500, default: "" },
  isRead: { type: Boolean, default: false, index: true },
  createdAt: { type: Date, default: Date.now, index: true }
});

notificationSchema.index({ recipientId: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
