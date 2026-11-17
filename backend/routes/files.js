
import express from "express";
import {
  requireAccessToken,
  requireTeacherOrAdmin,
  requireSubjectAssignment
} from "../middleware/authorization.js";
import { upload } from "../middleware/upload.js";
import * as filesController from "../controllers/filesController.js";

const router = express.Router();

router.post(
  "/upload",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  upload.array("file"),
  filesController.uploadNotes
);

router.get(
  "/files",
  requireAccessToken,
  filesController.listNotes
);

router.delete(
  "/delete",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  filesController.deleteNote
);

export default router;
