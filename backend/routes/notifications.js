import express from "express";
import { requireAccessToken } from "../middleware/authorization.js";
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from "../controllers/notificationController.js";

const router = express.Router();

router.get("/", requireAccessToken, listNotifications);
router.patch("/read-all", requireAccessToken, markAllNotificationsRead);
router.patch("/:notificationId/read", requireAccessToken, markNotificationRead);

export default router;
