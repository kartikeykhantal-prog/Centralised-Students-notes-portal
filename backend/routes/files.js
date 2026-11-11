
import express from "express";

import {
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  requireAdmin
} from "../middleware/authorization.js";

import { upload } from "../middleware/upload.js";
import * as filesController from "../controllers/filesController.js";

const router = express.Router();

// Teachers and admins can upload to permitted subjects
router.post(
  "/upload",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  upload.array("file"),
  filesController.uploadNotes
);

// Everyone can view notes
router.get("/files", filesController.listNotes);

// Only admins can delete notes
router.delete(
  "/delete",
  requireAdmin,
  filesController.deleteNote
);

export default router;
