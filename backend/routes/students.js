
import express from "express";

import { requireAdmin } from "../middleware/authorization.js";
import { studentListUpload } from "../middleware/studentListUpload.js";
import { uploadAuthorizedStudents } from "../controllers/studentController.js";

const router = express.Router();

router.post(
  "/admin/students/upload",
  requireAdmin,
  studentListUpload.single("file"),
  uploadAuthorizedStudents
);

export default router;
