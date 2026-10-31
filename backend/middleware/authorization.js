
import { verifyAccessToken } from "../config/authentication.js";
import { User, Subject } from "../models.js";

const requireAccessToken = (req, res, next) => {
  const authorizationHeader = req.headers.authorization || "";

  if (!authorizationHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Access token is required"
    });
  }

  try {
    req.auth = verifyAccessToken(
      authorizationHeader.slice("Bearer ".length)
    );
    next();
  } catch {
    return res.status(401).json({
      message: "Access token is invalid or expired"
    });
  }
};

const requireSuperAdmin = (req, res, next) => {
  requireAccessToken(req, res, () => {
    if (!["admin", "superadmin"].includes(req.auth.role)) {
      return res.status(403).json({
        message: "Super Admin access is required"
      });
    }

    next();
  });
};

const requireAdmin = requireSuperAdmin;

const requireTeacherOrAdmin = (req, res, next) => {
  requireAccessToken(req, res, async () => {
    if (["admin", "superadmin"].includes(req.auth.role)) {
      req.auth.assignedSemesters = [];
      req.auth.assignedSubjects = [];
      return next();
    }

    if (req.auth.role !== "teacher") {
      return res.status(403).json({
        message: "Teacher or Super Admin access is required"
      });
    }

    try {
      const teacher = await User.findById(req.auth.sub).select(
        "role assignedSemesters assignedSubjects"
      );

      if (!teacher || teacher.role !== "teacher") {
        return res.status(403).json({
          message: "Teacher account is unavailable"
        });
      }

      req.auth.assignedSemesters = teacher.assignedSemesters || [];
      req.auth.assignedSubjects = teacher.assignedSubjects || [];

      next();
    } catch (error) {
      next(error);
    }
  });
};
const requireTeacher = (req, res, next) => {
  requireAccessToken(req, res, () => {
    if (req.auth.role !== "teacher") {
      return res.status(403).json({
        message: "Teacher access is required"
      });
    }

    next();
  });
};

const requireSubjectAssignment = async (req, res, next) => {
  if (["admin", "superadmin"].includes(req.auth.role)) {
    return next();
  }

  try {
    const subjectId = req.query.subject;

    if (!subjectId) {
      return res.status(400).json({
        message: "Subject ID is required"
      });
    }

    const subject = await Subject.findOne({
      subjectId,
      isActive: true
    });

    if (!subject) {
      return res.status(404).json({
        message: "Subject not found"
      });
    }

    const hasSubjectAssignment =
      req.auth.assignedSubjects.includes(subjectId);

    const hasSemesterAssignment =
      req.auth.assignedSemesters.includes(subject.semester);

    if (!hasSubjectAssignment && !hasSemesterAssignment) {
      return res.status(403).json({
        message: "You are not assigned to this subject"
      });
    }

    req.subject = subject;
    next();
  } catch (error) {
    next(error);
  }
};

export {
  requireAccessToken,
  requireAdmin,
  requireSuperAdmin,
  requireTeacherOrAdmin,
  requireTeacher,
  requireSubjectAssignment
};
