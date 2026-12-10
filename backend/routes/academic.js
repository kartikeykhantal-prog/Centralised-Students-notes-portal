import express from "express";

import {
  requireAccessToken,
  requireSuperAdmin,
  requireTeacher
} from "../middleware/authorization.js";

import * as academicController from "../controllers/academicController.js";

const router = express.Router();

router.get("/semesters", requireAccessToken, academicController.getSemesters);

router.post("/semesters", requireSuperAdmin, academicController.createSemester);
router.patch("/semesters/:number", requireSuperAdmin, academicController.updateSemester);

router.post("/subjects", requireSuperAdmin, academicController.createSubject);
router.patch("/subjects/:subjectId", requireSuperAdmin, academicController.updateSubject);
router.post("/teachers", requireSuperAdmin, academicController.createTeacher);

router.patch(
  "/teachers/:teacherId/assignments",
  requireSuperAdmin,
  academicController.updateTeacherAssignments
);
router.get(
  "/teachers",
  requireSuperAdmin,
  academicController.getAllTeachers
);
router.delete(
  "/teachers/:teacherId",
  requireSuperAdmin,
  academicController.deleteTeacher
);

router.get(
  "/teacher/assignments",
  requireTeacher,
  academicController.getTeacherAssignments
);

export default router;
