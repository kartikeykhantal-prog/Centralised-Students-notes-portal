import express from "express";

import { requireAccessToken } from "../middleware/authorization.js";
import * as chatController from "../controllers/chatController.js";

const router = express.Router();

router.post("/chat", requireAccessToken, chatController.chat);
router.post("/image", requireAccessToken, chatController.image);

export default router;
