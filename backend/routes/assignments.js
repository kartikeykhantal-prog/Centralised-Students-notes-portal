import express from "express";
import {
  requireAccessToken,
  requireTeacherOrAdmin,
  requireSubjectAssignment
} from "../middleware/authorization.js";
import { upload } from "../middleware/upload.js";
import * as assignmentController from "../controllers/assignmentController.js";

const router = express.Router();

router.get(
  "/assignments",
  requireAccessToken,
  assignmentController.listAssignments
);

router.post(
  "/assignments",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  upload.single("file"),
  assignmentController.createAssignment
);

router.patch(
  "/assignments/:assignmentId",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  upload.single("file"),
  assignmentController.updateAssignment
);

router.delete(
  "/assignments/:assignmentId",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  assignmentController.deleteAssignment
);

router.post(
  "/assignments/:assignmentId/submissions",
  requireAccessToken,
  upload.single("file"),
  assignmentController.submitAssignment
);

router.get(
  "/assignments/:assignmentId/submissions",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  assignmentController.listSubmissions
);

router.patch(
  "/assignments/:assignmentId/submissions/:submissionId",
  requireTeacherOrAdmin,
  requireSubjectAssignment,
  assignmentController.reviewSubmission
);

export default router;
