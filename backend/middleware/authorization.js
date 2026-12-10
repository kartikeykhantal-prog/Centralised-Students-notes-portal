
import { verifyAccessToken } from "../config/authentication.js";
import { User, Subject } from "../models.js";

const requireAccessToken = async (req, res, next) => {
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
  } catch {
    return res.status(401).json({
      message: "Access token is invalid or expired"
    });
  }

  // Teacher access tokens are stateless JWTs, so check the account still exists.
  // This makes deleting a teacher effective immediately, even for an unexpired token.
  if (req.auth.role === "teacher") {
    try {
      const activeTeacher = await User.exists({
        _id: req.auth.sub,
        role: "teacher"
      });

      if (!activeTeacher) {
        return res.status(401).json({
          message: "Teacher account is unavailable"
        });
      }
    } catch (error) {
      return next(error);
    }
  }

  next();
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

const buildLegacyAssignments = async (teacher) => {
  const subjectIds = (teacher.assignedSubjects || []).map(String);

  if (!subjectIds.length) return [];

  const subjects = await Subject.find({
    subjectId: { $in: subjectIds },
    isActive: true
  }).lean();

  const grouped = new Map();

  for (const subject of subjects) {
    const branchCodes =
      subject.branchCodes?.length
        ? subject.branchCodes
        : subject.branch
          ? [subject.branch]
          : [];

    for (const branchCode of branchCodes) {
      const semester = Number(subject.semester);
      const key = `${semester}-${branchCode}`;

      if (!grouped.has(key)) {
        grouped.set(key, {
          semester,
          branches: [{
            branchCode,
            subjects: []
          }]
        });
      }

      grouped.get(key).branches[0].subjects.push(subject.subjectId);
    }
  }

  return [...grouped.values()];
};

const requireTeacherOrAdmin = (req, res, next) => {
  requireAccessToken(req, res, async () => {
    if (["admin", "superadmin"].includes(req.auth.role)) {
      req.auth.assignedSemesters = [];
      req.auth.assignedSubjects = [];
      req.auth.teachingAssignments = [];
      return next();
    }

    if (req.auth.role !== "teacher") {
      return res.status(403).json({
        message: "Teacher or Super Admin access is required"
      });
    }

    try {
      const teacher = await User.findById(req.auth.sub).select(
        "role name username assignedSemesters assignedSubjects teachingAssignments"
      ).lean();

      if (!teacher || teacher.role !== "teacher") {
        return res.status(403).json({
          message: "Teacher account is unavailable"
        });
      }

      const assignments = teacher.teachingAssignments?.length
        ? teacher.teachingAssignments
        : await buildLegacyAssignments(teacher);

      req.auth.teacherName = teacher.name || teacher.username;
      req.auth.assignedSemesters = teacher.assignedSemesters || [];
      req.auth.assignedSubjects = teacher.assignedSubjects || [];
      req.auth.teachingAssignments = assignments;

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
    }).lean();

    if (!subject) {
      return res.status(404).json({
        message: "Subject not found"
      });
    }

    const subjectBranches =
      subject.branchCodes?.length
        ? subject.branchCodes
        : subject.branch
          ? [subject.branch]
          : [];

    const isAssigned = (req.auth.teachingAssignments || []).some(
      (assignment) =>
        Number(assignment.semester) === Number(subject.semester) &&
        (assignment.branches || []).some(
          (branch) =>
            subjectBranches.includes(
              String(branch.branchCode).toUpperCase()
            ) &&
            (branch.subjects || []).some(
              (id) => String(id) === String(subjectId)
            )
        )
    );

    if (!isAssigned) {
      return res.status(403).json({
        message: "You are not assigned to this subject and branch"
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
