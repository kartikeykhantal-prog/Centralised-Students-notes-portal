import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { ApiError } from "../utils/apiError.js";

const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export const listNotifications = asyncHandler(async (req, res) => {
  // Notifications are a student-facing feature. Never expose teacher/admin
  // notifications through this endpoint.
  if (req.auth.role !== "student") {
    return res.json({ success: true, data: [], unreadCount: 0 });
  }

  const recipientId = String(req.auth.sub);
  const filter = { recipientId, recipientRole: "student" };
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ ...filter, isRead: false })
  ]);

  res.json({
    success: true,
    data: notifications.map((item) => ({
      id: String(item._id),
      type: item.type,
      title: item.title,
      message: item.message,
      link: item.link,
      isRead: item.isRead,
      createdAt: item.createdAt
    })),
    unreadCount
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  if (req.auth.role !== "student") {
    throw new ApiError(403, "Only students can manage student notifications");
  }

  if (!mongoose.isValidObjectId(req.params.notificationId)) {
    throw new ApiError(400, "Invalid notification ID");
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.notificationId, recipientId: String(req.auth.sub), recipientRole: "student" },
    { $set: { isRead: true } },
    { new: true }
  ).lean();

  if (!notification) throw new ApiError(404, "Notification not found");

  res.json({ success: true, message: "Notification marked as read" });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  if (req.auth.role !== "student") {
    throw new ApiError(403, "Only students can manage student notifications");
  }

  await Notification.updateMany(
    { recipientId: String(req.auth.sub), recipientRole: "student", isRead: false },
    { $set: { isRead: true } }
  );

  res.json({ success: true, message: "All notifications marked as read" });
});

export const clearAllNotifications = asyncHandler(async (req, res) => {
  if (req.auth.role !== "student") {
    throw new ApiError(403, "Only students can clear student notifications");
  }

  const result = await Notification.deleteMany({
    recipientId: String(req.auth.sub),
    recipientRole: "student"
  });

  res.json({
    success: true,
    message: "All notifications cleared",
    deletedCount: result.deletedCount
  });
});
