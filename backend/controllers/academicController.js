
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { Branch, RefreshToken, Semester, Subject, User } from "../models.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import Notification from "../models/Notification.js";

const validateBranchCodes = async (branchCodes) => {
  if (!Array.isArray(branchCodes) || branchCodes.length !== 1) {
    throw new ApiError(400, "Select exactly one branch for this subject");
  }

  const code = typeof branchCodes[0] === "string"
    ? branchCodes[0].trim().toUpperCase()
    : "";

  if (!/^[A-Z0-9_-]{2,15}$/.test(code)) {
    throw new ApiError(400, "Invalid branch code");
  }

  if (!await Branch.exists({ code, isActive: true })) {
    throw new ApiError(400, "Selected branch is inactive or unavailable");
  }

  return [code];
};

const subjectBranchCodes = (subject) =>
  subject.branchCodes?.length
    ? subject.branchCodes.map((code) => String(code).toUpperCase())
    : subject.branch
      ? [String(subject.branch).toUpperCase()]
      : [];

const normalizeAssignments = (assignments) => {
  const result = new Map();

  for (const assignment of assignments) {
    const semester = Number(assignment.semester);

    if (!result.has(semester)) {
      result.set(semester, new Map());
    }

    for (const branch of assignment.branches || []) {
      const branchCode = String(branch.branchCode || "").trim().toUpperCase();

      if (!result.get(semester).has(branchCode)) {
        result.get(semester).set(branchCode, new Set());
      }

      for (const subjectId of branch.subjects || []) {
        result.get(semester).get(branchCode).add(String(subjectId).trim());
      }
    }
  }

  return [...result.entries()].map(([semester, branches]) => ({
    semester,
    branches: [...branches.entries()].map(([branchCode, subjects]) => ({
      branchCode,
      subjects: [...subjects]
    }))
  }));
};

const validateTeacherAssignments = async (input) => {
  if (!Array.isArray(input)) {
    throw new ApiError(400, "Teaching assignments must be an array");
  }

  const assignments = normalizeAssignments(input);

  for (const assignment of assignments) {
    if (
      !Number.isInteger(assignment.semester) ||
      assignment.semester < 1 ||
      assignment.semester > 8
    ) {
      throw new ApiError(400, "Invalid semester assignment");
    }

    if (!await Semester.exists({
      number: assignment.semester,
      isActive: true
    })) {
      throw new ApiError(400, `Semester ${assignment.semester} is unavailable`);
    }

    for (const branch of assignment.branches) {
      if (!/^[A-Z0-9_-]{2,15}$/.test(branch.branchCode)) {
        throw new ApiError(400, "Invalid branch assignment");
      }

      if (!await Branch.exists({
        code: branch.branchCode,
        isActive: true
      })) {
        throw new ApiError(400, `Branch ${branch.branchCode} is unavailable`);
      }

      if (!branch.subjects.length) {
        throw new ApiError(400, `Select at least one subject for ${branch.branchCode}`);
      }

      const subjects = await Subject.find({
        subjectId: { $in: branch.subjects },
        semester: assignment.semester,
        isActive: true
      }).lean();

      if (subjects.length !== branch.subjects.length) {
        throw new ApiError(
          400,
          "One or more selected subjects are inactive or belong to another semester"
        );
      }

      for (const subject of subjects) {
        if (!subjectBranchCodes(subject).includes(branch.branchCode)) {
          throw new ApiError(
            400,
            `${subject.title} does not belong to branch ${branch.branchCode}`
          );
        }
      }
    }
  }

  return assignments;
};

const flattenAssignments = (assignments) => {
  const semesters = [...new Set(
    assignments.map((item) => Number(item.semester))
  )];

  const subjects = [...new Set(
    assignments.flatMap((item) =>
      (item.branches || []).flatMap((branch) => branch.subjects || [])
    )
  )];

  return {
    assignedSemesters: semesters,
    assignedSubjects: subjects
  };
};

const getEffectiveAssignments = async (teacher) => {
  if (teacher.teachingAssignments?.length) {
    return teacher.teachingAssignments;
  }

  const subjectIds = (teacher.assignedSubjects || []).map(String);
  if (!subjectIds.length) return [];

  const subjects = await Subject.find({
    subjectId: { $in: subjectIds },
    isActive: true
  }).lean();

  const grouped = new Map();

  for (const subject of subjects) {
    for (const branchCode of subjectBranchCodes(subject)) {
      const key = `${subject.semester}-${branchCode}`;

      if (!grouped.has(key)) {
        grouped.set(key, {
          semester: Number(subject.semester),
          branches: [{ branchCode, subjects: [] }]
        });
      }

      grouped.get(key).branches[0].subjects.push(subject.subjectId);
    }
  }

  return [...grouped.values()];
};

const getSemesters = asyncHandler(async (req, res) => {
  let semesters = await Semester.find({ isActive: true })
    .sort({ number: 1 })
    .lean();

  let subjectFilter = { isActive: true };

  if (req.auth.role === "student") {
    const student = await User.findById(req.auth.sub)
      .select("branch role currentSemester")
      .lean();

    if (!student || student.role !== "student" || !student.branch) {
      throw new ApiError(
        403,
        "Your account does not have a branch assigned. Contact the administrator."
      );
    }

    const branch = student.branch.trim().toUpperCase();
    const currentSemester = Number(student.currentSemester);

    if (
      !Number.isInteger(currentSemester) ||
      currentSemester < 1 ||
      currentSemester > 8
    ) {
      throw new ApiError(
        403,
        "Your current semester is not configured. Contact the administrator."
      );
    }

    if (!await Branch.exists({ code: branch, isActive: true })) {
      throw new ApiError(
        403,
        "Your branch is inactive or unavailable. Contact the administrator."
      );
    }

    const firstSemester = Math.floor((currentSemester - 1) / 2) * 2 + 1;
    const academicYearSemesters = [firstSemester, firstSemester + 1];

    semesters = semesters.filter((item) =>
      academicYearSemesters.includes(Number(item.number))
    );

    subjectFilter.semester = { $in: academicYearSemesters };

    subjectFilter.$and = [{
      $or: [
        { branchCodes: [branch] },
        {
          $and: [
            { branch },
            {
              $or: [
                { branchCodes: { $exists: false } },
                { branchCodes: { $size: 0 } }
              ]
            }
          ]
        }
      ]
    }];
  } else if (req.auth.role === "teacher") {
    const teacher = await User.findById(req.auth.sub)
      .select("role assignedSubjects teachingAssignments")
      .lean();

    if (!teacher || teacher.role !== "teacher") {
      throw new ApiError(403, "Teacher account is unavailable");
    }

    const assignments = await getEffectiveAssignments(teacher);

    const ids = assignments.flatMap((item) =>
      (item.branches || []).flatMap((branch) => branch.subjects || [])
    );

    subjectFilter.subjectId = { $in: [...new Set(ids)] };
  } else if (["admin", "superadmin"].includes(req.auth.role)) {
    const branchCode =
      typeof req.query.branch === "string"
        ? req.query.branch.trim().toUpperCase()
        : "";

    // No branch parameter: return all subjects for dashboard statistics.
    if (branchCode) {
      const branchExists = await Branch.exists({
        code: branchCode,
        isActive: true
      });

      if (!branchExists) {
        throw new ApiError(404, "Selected branch not found or inactive");
      }

      subjectFilter.$and = [{
        $or: [
          { branchCodes: branchCode },
          {
            $and: [
              { branch: branchCode },
              {
                $or: [
                  { branchCodes: { $exists: false } },
                  { branchCodes: { $size: 0 } }
                ]
              }
            ]
          }
        ]
      }];
    }
  }

  const subjects = await Subject.find(subjectFilter)
    .sort({ title: 1 })
    .lean();

  const data = semesters.map((semester) => ({
    ...semester,
    subjects: subjects.filter(
      (subject) => Number(subject.semester) === Number(semester.number)
    )
  }));

  res.status(200).json(
    new ApiResponse(200, data, "Academic data fetched")
  );
});

const createSemester = asyncHandler(async (req, res) => {
  const number = Number(req.body.number);
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";

  if (!Number.isInteger(number) || number < 1 || number > 8 || !title) {
    throw new ApiError(400, "A valid semester number (1–8) and title are required");
  }

  if (await Semester.findOne({ number })) {
    throw new ApiError(409, "Semester already exists");
  }

  const semester = await Semester.create({ number, title, isActive: true });
  res.status(201).json(new ApiResponse(201, semester, "Semester created"));
});

const updateSemester = asyncHandler(async (req, res) => {
  const number = Number(req.params.number);
  const updates = {};

  if (!Number.isInteger(number) || number < 1 || number > 8) {
    throw new ApiError(400, "Invalid semester number");
  }

  if (typeof req.body.title === "string") {
    const title = req.body.title.trim();
    if (!title) throw new ApiError(400, "Semester title cannot be empty");
    updates.title = title;
  }

  if (typeof req.body.isActive === "boolean") {
    updates.isActive = req.body.isActive;
  }

  if (!Object.keys(updates).length) {
    throw new ApiError(400, "No valid semester updates provided");
  }

  const semester = await Semester.findOneAndUpdate(
    { number },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!semester) throw new ApiError(404, "Semester not found");

  res.status(200).json(new ApiResponse(200, semester, "Semester updated"));
});

const createSubject = asyncHandler(async (req, res) => {
  const subjectId = typeof req.body.subjectId === "string" ? req.body.subjectId.trim() : "";
  const subjectCode = typeof req.body.subjectCode === "string" ? req.body.subjectCode.trim().toUpperCase() : "";
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const semester = Number(req.body.semester);

  if (
    !/^[a-zA-Z0-9_-]{1,80}$/.test(subjectId) ||
    !subjectCode ||
    !title ||
    !Number.isInteger(semester) ||
    semester < 1 ||
    semester > 8
  ) {
    throw new ApiError(400, "Valid subject ID, code, title and semester are required");
  }

  if (!await Semester.exists({ number: semester, isActive: true })) {
    throw new ApiError(400, "Selected semester is unavailable");
  }

  if (await Subject.findOne({ $or: [{ subjectId }, { subjectCode }] })) {
    throw new ApiError(409, "Subject ID or subject code already exists");
  }

  const branchCodes = await validateBranchCodes(req.body.branchCodes ?? []);

  const subject = await Subject.create({
    subjectId,
    subjectCode,
    title,
    semester,
    branchCodes,
    isActive: true
  });

  res.status(201).json(new ApiResponse(201, subject, "Subject created"));
});

const updateSubject = asyncHandler(async (req, res) => {
  const subjectId = req.params.subjectId;
  const updates = {};

  if (typeof req.body.subjectCode === "string") {
    const subjectCode = req.body.subjectCode.trim().toUpperCase();
    if (!subjectCode) throw new ApiError(400, "Subject code cannot be empty");

    if (await Subject.findOne({ subjectCode, subjectId: { $ne: subjectId } })) {
      throw new ApiError(409, "Subject code already exists");
    }
    updates.subjectCode = subjectCode;
  }

  if (typeof req.body.title === "string") {
    const title = req.body.title.trim();
    if (!title) throw new ApiError(400, "Subject title cannot be empty");
    updates.title = title;
  }

  if (req.body.semester !== undefined) {
    const semester = Number(req.body.semester);
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      throw new ApiError(400, "Invalid semester number");
    }
    if (!await Semester.exists({ number: semester, isActive: true })) {
      throw new ApiError(400, "Selected semester is unavailable");
    }
    updates.semester = semester;
  }

  if (req.body.branchCodes !== undefined) {
    updates.branchCodes = await validateBranchCodes(req.body.branchCodes);
  }

  if (typeof req.body.isActive === "boolean") {
    updates.isActive = req.body.isActive;
  }

  if (!Object.keys(updates).length) {
    throw new ApiError(400, "No valid subject updates provided");
  }

  const subject = await Subject.findOneAndUpdate(
    { subjectId },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!subject) throw new ApiError(404, "Subject not found");

  res.status(200).json(new ApiResponse(200, subject, "Subject updated"));
});

const createTeacher = asyncHandler(async (req, res) => {
  const username = typeof req.body.username === "string"
    ? req.body.username.trim().toLowerCase()
    : "";
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    throw new ApiError(400, "Username must be 3–30 characters and contain only letters, numbers, dots, underscores or hyphens");
  }

  if (!name) throw new ApiError(400, "Teacher name is required");
  if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters");
  if (await User.findOne({ username })) throw new ApiError(409, "Username already exists");

  const teachingAssignments = await validateTeacherAssignments(
    req.body.teachingAssignments ?? []
  );

  const legacy = flattenAssignments(teachingAssignments);
  const passwordHash = await bcrypt.hash(password, 12);

  const teacher = await User.create({
    username,
    name,
    passwordHash,
    role: "teacher",
    teachingAssignments,
    ...legacy
  });

  res.status(201).json(new ApiResponse(201, {
    id: teacher._id,
    username: teacher.username,
    name: teacher.name,
    role: teacher.role,
    teachingAssignments: teacher.teachingAssignments,
    assignedSemesters: teacher.assignedSemesters,
    assignedSubjects: teacher.assignedSubjects
  }, "Teacher created successfully"));
});

const updateTeacherAssignments = asyncHandler(async (req, res) => {
  const teacher = await User.findOne({
    _id: req.params.teacherId,
    role: "teacher"
  });

  if (!teacher) throw new ApiError(404, "Teacher not found");

  const teachingAssignments = await validateTeacherAssignments(
    req.body.teachingAssignments
  );

  const previousSubjectIds = new Set([
    ...(teacher.assignedSubjects || []).map(String),
    ...(teacher.teachingAssignments || []).flatMap((item) =>
      (item.branches || []).flatMap((branch) =>
        (branch.subjects || []).map(String)
      )
    )
  ]);
  const nextSubjectIds = [
    ...new Set(teachingAssignments.flatMap((item) =>
      (item.branches || []).flatMap((branch) =>
        (branch.subjects || []).map(String)
      )
    ))
  ];
  const newlyAssignedSubjectIds = nextSubjectIds.filter(
    (subjectId) => !previousSubjectIds.has(subjectId)
  );

  const legacy = flattenAssignments(teachingAssignments);

  teacher.teachingAssignments = teachingAssignments;
  teacher.assignedSemesters = legacy.assignedSemesters;
  teacher.assignedSubjects = legacy.assignedSubjects;

  await teacher.save();

  if (newlyAssignedSubjectIds.length) {
    try {
      const newlyAssignedSubjects = await Subject.find({
        subjectId: { $in: newlyAssignedSubjectIds }
      }).select("title subjectCode semester").lean();

      const subjectSummary = newlyAssignedSubjects
        .map((subject) => `${subject.subjectCode} — ${subject.title} (Sem ${subject.semester})`)
        .join(", ");
      const notificationMessage = subjectSummary
        ? `You have been assigned: ${subjectSummary}.`.slice(0, 500)
        : "The administrator has assigned new subjects to your account.";

      await Notification.create({
        recipientId: String(teacher._id),
        recipientRole: "teacher",
        type: "assignment",
        title: "New teaching assignment",
        message: notificationMessage,
        link: "/teacher-dashboard"
      });
    } catch (notificationError) {
      console.warn("[NOTIFICATIONS] Could not notify teacher:", notificationError.message);
    }
  }

  res.status(200).json(new ApiResponse(200, {
    id: teacher._id,
    username: teacher.username,
    name: teacher.name,
    teachingAssignments: teacher.teachingAssignments,
    assignedSemesters: teacher.assignedSemesters,
    assignedSubjects: teacher.assignedSubjects
  }, "Teacher assignments updated successfully"));
});

const getAllTeachers = asyncHandler(async (req, res) => {
  const teachers = await User.find({ role: "teacher" })
    .select("_id username name assignedSemesters assignedSubjects teachingAssignments createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const effective = await Promise.all(
    teachers.map(async (teacher) => ({
      teacher,
      assignments: await getEffectiveAssignments(teacher)
    }))
  );

  const subjectIds = [...new Set(effective.flatMap(({ assignments }) =>
    assignments.flatMap((item) =>
      (item.branches || []).flatMap((branch) => branch.subjects || [])
    )
  ))];

  const subjects = await Subject.find({ subjectId: { $in: subjectIds } })
    .select("subjectId subjectCode title semester branchCodes branch")
    .lean();

  const subjectMap = new Map(subjects.map((subject) => [
    subject.subjectId,
    subject
  ]));

  const data = effective.map(({ teacher, assignments }) => {
    const legacy = flattenAssignments(assignments);

    return {
      id: teacher._id,
      username: teacher.username,
      name: teacher.name || "",
      teachingAssignments: assignments,
      assignedSemesters: legacy.assignedSemesters.length
        ? legacy.assignedSemesters
        : teacher.assignedSemesters || [],
      assignedSubjects: legacy.assignedSubjects
        .map((id) => subjectMap.get(id))
        .filter(Boolean),
      createdAt: teacher.createdAt
    };
  });

  res.status(200).json(new ApiResponse(200, data, "Teachers fetched successfully"));
});

const deleteTeacher = asyncHandler(async (req, res) => {
  const teacherId = req.params.teacherId;

  if (!mongoose.isValidObjectId(teacherId)) {
    throw new ApiError(400, "Invalid teacher ID");
  }

  const teacher = await User.findOne({
    _id: teacherId,
    role: "teacher"
  }).select("_id username").lean();

  if (!teacher) {
    throw new ApiError(404, "Teacher not found");
  }

  // Revoke refresh sessions so the removed account cannot obtain new access tokens.
  await RefreshToken.deleteMany({ userId: String(teacher._id) });
  await User.deleteOne({ _id: teacher._id, role: "teacher" });

  // Keep notes, assignments and submissions as historical academic records.
  res.status(200).json(
    new ApiResponse(200, {
      id: String(teacher._id),
      username: teacher.username
    }, "Teacher account deleted successfully")
  );
});

const getTeacherAssignments = asyncHandler(async (req, res) => {
  const teacher = await User.findById(req.auth.sub)
    .select("username name assignedSemesters assignedSubjects teachingAssignments")
    .lean();

  if (!teacher) throw new ApiError(404, "Teacher not found");

  const teachingAssignments = await getEffectiveAssignments(teacher);
  const legacy = flattenAssignments(teachingAssignments);

  const subjects = await Subject.find({
    isActive: true,
    subjectId: { $in: legacy.assignedSubjects }
  }).sort({ semester: 1, title: 1 }).lean();

  res.status(200).json(new ApiResponse(200, {
    username: teacher.username,
    name: teacher.name || teacher.username,
    teachingAssignments,
    assignedSemesters: legacy.assignedSemesters,
    assignedSubjects: subjects
  }, "Teacher assignments fetched"));
});

export {
  getSemesters,
  createSemester,
  updateSemester,
  createSubject,
  updateSubject,
  createTeacher,
  updateTeacherAssignments,
  getAllTeachers,
  getTeacherAssignments,
  deleteTeacher
};
