
import bcrypt from "bcryptjs";
import { Branch, Semester, Subject, User } from "../models.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Validate branch codes against active branches.
// Empty arrays are allowed for legacy subjects that are not yet assigned.
const validateBranchCodes = async (branchCodes) => {
  if (!Array.isArray(branchCodes)) {
    throw new ApiError(400, "Branch codes must be an array");
  }

  const codes = [
    ...new Set(
      branchCodes
        .filter((code) => typeof code === "string")
        .map((code) => code.trim().toUpperCase())
    )
  ];

  if (codes.length !== branchCodes.length) {
    throw new ApiError(400, "Invalid or duplicate branch codes");
  }

  if (codes.some((code) => !/^[A-Z0-9_-]{2,15}$/.test(code))) {
    throw new ApiError(400, "One or more branch codes are invalid");
  }

  if (codes.length > 0) {
    const activeBranches = await Branch.find({
      code: { $in: codes },
      isActive: true
    }).distinct("code");

    if (activeBranches.length !== codes.length) {
      throw new ApiError(
        400,
        "One or more selected branches are inactive or unavailable"
      );
    }
  }

  return codes;
};

const getSemesters = asyncHandler(async (req, res) => {
  const semesters = await Semester.find({
    isActive: true
  })
    .sort({ number: 1 })
    .lean();

  let subjectFilter = { isActive: true };

  if (req.auth.role === "student") {
    // Always use the student's saved branch, not a branch supplied by the client.
    const student = await User.findById(req.auth.sub)
      .select("branch role")
      .lean();

    if (!student || student.role !== "student" || !student.branch) {
      throw new ApiError(
        403,
        "Your account does not have a branch assigned. Contact the administrator."
      );
    }

    const branch = student.branch.toUpperCase();

    const activeBranch = await Branch.exists({
      code: branch,
      isActive: true
    });

    if (!activeBranch) {
      throw new ApiError(
        403,
        "Your branch is inactive or unavailable. Contact the administrator."
      );
    }

    subjectFilter.$or = [
      { branchCodes: branch },
      { branch: branch }
    ];
  } else if (req.auth.role === "teacher") {
    // Teachers only receive subjects assigned to their account.
    const teacher = await User.findById(req.auth.sub)
      .select("role assignedSubjects")
      .lean();

    if (!teacher || teacher.role !== "teacher") {
      throw new ApiError(403, "Teacher account is unavailable");
    }

    subjectFilter.subjectId = {
      $in: teacher.assignedSubjects || []
    };
  }

  // Admins can see all active subjects, including unassigned legacy subjects.
  const subjects = await Subject.find(subjectFilter)
    .sort({ title: 1 })
    .lean();

  const data = semesters.map((semester) => ({
    ...semester,
    subjects: subjects.filter(
      (subject) => subject.semester === semester.number
    )
  }));

  res.status(200).json(
    new ApiResponse(200, data, "Academic data fetched")
  );
});

const createSemester = asyncHandler(async (req, res) => {
  const number = Number(req.body.number);
  const title =
    typeof req.body.title === "string"
      ? req.body.title.trim()
      : "";

  if (
    !Number.isInteger(number) ||
    number < 1 ||
    number > 8 ||
    !title
  ) {
    throw new ApiError(
      400,
      "A valid semester number (1–8) and title are required"
    );
  }

  const existing = await Semester.findOne({ number });

  if (existing) {
    throw new ApiError(409, "Semester already exists");
  }

  const semester = await Semester.create({
    number,
    title,
    isActive: true
  });

  res.status(201).json(
    new ApiResponse(201, semester, "Semester created")
  );
});

const updateSemester = asyncHandler(async (req, res) => {
  const number = Number(req.params.number);
  const updates = {};

  if (
    !Number.isInteger(number) ||
    number < 1 ||
    number > 8
  ) {
    throw new ApiError(400, "Invalid semester number");
  }

  if (typeof req.body.title === "string") {
    const title = req.body.title.trim();

    if (!title) {
      throw new ApiError(400, "Semester title cannot be empty");
    }

    updates.title = title;
  }

  if (typeof req.body.isActive === "boolean") {
    updates.isActive = req.body.isActive;
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid semester updates provided");
  }

  const semester = await Semester.findOneAndUpdate(
    { number },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!semester) {
    throw new ApiError(404, "Semester not found");
  }

  res.status(200).json(
    new ApiResponse(200, semester, "Semester updated")
  );
});

const createSubject = asyncHandler(async (req, res) => {
  const subjectId =
    typeof req.body.subjectId === "string"
      ? req.body.subjectId.trim()
      : "";

  const subjectCode =
    typeof req.body.subjectCode === "string"
      ? req.body.subjectCode.trim().toUpperCase()
      : "";

  const title =
    typeof req.body.title === "string"
      ? req.body.title.trim()
      : "";

  const semester = Number(req.body.semester);

  if (
    !/^[a-zA-Z0-9_-]{1,80}$/.test(subjectId) ||
    !subjectCode ||
    !title ||
    !Number.isInteger(semester) ||
    semester < 1 ||
    semester > 8
  ) {
    throw new ApiError(
      400,
      "Valid subject ID, code, title and semester are required"
    );
  }

  const semesterExists = await Semester.exists({
    number: semester,
    isActive: true
  });

  if (!semesterExists) {
    throw new ApiError(400, "Selected semester is unavailable");
  }

  const duplicate = await Subject.findOne({
    $or: [{ subjectId }, { subjectCode }]
  });

  if (duplicate) {
    throw new ApiError(
      409,
      "Subject ID or subject code already exists"
    );
  }

  const branchCodes = await validateBranchCodes(
    req.body.branchCodes ?? []
  );

  const subject = await Subject.create({
    subjectId,
    subjectCode,
    title,
    semester,
    branchCodes,
    isActive: true
  });

  res.status(201).json(
    new ApiResponse(201, subject, "Subject created")
  );
});

const updateSubject = asyncHandler(async (req, res) => {
  const subjectId = req.params.subjectId;
  const updates = {};

  if (typeof req.body.subjectCode === "string") {
    const subjectCode = req.body.subjectCode.trim().toUpperCase();

    if (!subjectCode) {
      throw new ApiError(400, "Subject code cannot be empty");
    }

    const duplicate = await Subject.findOne({
      subjectCode,
      subjectId: { $ne: subjectId }
    });

    if (duplicate) {
      throw new ApiError(409, "Subject code already exists");
    }

    updates.subjectCode = subjectCode;
  }

  if (typeof req.body.title === "string") {
    const title = req.body.title.trim();

    if (!title) {
      throw new ApiError(400, "Subject title cannot be empty");
    }

    updates.title = title;
  }

  if (req.body.semester !== undefined) {
    const semester = Number(req.body.semester);

    if (
      !Number.isInteger(semester) ||
      semester < 1 ||
      semester > 8
    ) {
      throw new ApiError(400, "Invalid semester number");
    }

    const semesterExists = await Semester.exists({
      number: semester,
      isActive: true
    });

    if (!semesterExists) {
      throw new ApiError(400, "Selected semester is unavailable");
    }

    updates.semester = semester;
  }

  if (req.body.branchCodes !== undefined) {
    updates.branchCodes = await validateBranchCodes(
      req.body.branchCodes
    );
  }

  if (typeof req.body.isActive === "boolean") {
    updates.isActive = req.body.isActive;
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid subject updates provided");
  }

  const subject = await Subject.findOneAndUpdate(
    { subjectId },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!subject) {
    throw new ApiError(404, "Subject not found");
  }

  res.status(200).json(
    new ApiResponse(200, subject, "Subject updated")
  );
});

const validateTeacherAssignments = async (
  assignedSemesters,
  assignedSubjects
) => {
  if (
    !Array.isArray(assignedSemesters) ||
    !Array.isArray(assignedSubjects)
  ) {
    throw new ApiError(
      400,
      "Semester and subject assignments must be arrays"
    );
  }

  const semesters = [
    ...new Set(assignedSemesters.map(Number))
  ];

  const subjects = [
    ...new Set(
      assignedSubjects.map((id) => String(id).trim())
    )
  ];

  if (
    semesters.some(
      (number) =>
        !Number.isInteger(number) ||
        number < 1 ||
        number > 8
    )
  ) {
    throw new ApiError(400, "Invalid semester assignment");
  }

  const validSemesters = await Semester.find({
    number: { $in: semesters },
    isActive: true
  }).distinct("number");

  if (validSemesters.length !== semesters.length) {
    throw new ApiError(
      400,
      "One or more assigned semesters are unavailable"
    );
  }

  const validSubjects = await Subject.find({
    subjectId: { $in: subjects },
    isActive: true
  }).distinct("subjectId");

  if (validSubjects.length !== subjects.length) {
    throw new ApiError(
      400,
      "One or more assigned subjects are unavailable"
    );
  }

  return {
    assignedSemesters: semesters,
    assignedSubjects: subjects
  };
};

const createTeacher = asyncHandler(async (req, res) => {
  const username =
    typeof req.body.username === "string"
      ? req.body.username.trim().toLowerCase()
      : "";

  const password =
    typeof req.body.password === "string"
      ? req.body.password
      : "";

  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    throw new ApiError(
      400,
      "Username must be 3–30 characters and contain only letters, numbers, dots, underscores or hyphens"
    );
  }

  if (password.length < 8) {
    throw new ApiError(
      400,
      "Password must contain at least 8 characters"
    );
  }

  const existingTeacher = await User.findOne({ username });

  if (existingTeacher) {
    throw new ApiError(409, "Username already exists");
  }

  const assignments = await validateTeacherAssignments(
    req.body.assignedSemesters ?? [],
    req.body.assignedSubjects ?? []
  );

  const passwordHash = await bcrypt.hash(password, 12);

  const teacher = await User.create({
    username,
    passwordHash,
    role: "teacher",
    ...assignments
  });

  res.status(201).json(
    new ApiResponse(
      201,
      {
        id: teacher._id,
        username: teacher.username,
        role: teacher.role,
        assignedSemesters: teacher.assignedSemesters,
        assignedSubjects: teacher.assignedSubjects
      },
      "Teacher created successfully"
    )
  );
});

const updateTeacherAssignments = asyncHandler(async (req, res) => {
  const teacher = await User.findOne({
    _id: req.params.teacherId,
    role: "teacher"
  });

  if (!teacher) {
    throw new ApiError(404, "Teacher not found");
  }

  const assignments = await validateTeacherAssignments(
    req.body.assignedSemesters,
    req.body.assignedSubjects
  );

  teacher.assignedSemesters = assignments.assignedSemesters;
  teacher.assignedSubjects = assignments.assignedSubjects;

  await teacher.save();

  res.status(200).json(
    new ApiResponse(
      200,
      {
        id: teacher._id,
        username: teacher.username,
        assignedSemesters: teacher.assignedSemesters,
        assignedSubjects: teacher.assignedSubjects
      },
      "Teacher assignments updated successfully"
    )
  );
});

const getAllTeachers = asyncHandler(async (req, res) => {
  const teachers = await User.find({ role: "teacher" })
    .select("_id username assignedSemesters assignedSubjects createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const subjects = await Subject.find({
    subjectId: {
      $in: teachers.flatMap(
        (teacher) => teacher.assignedSubjects || []
      )
    }
  })
    .select("subjectId subjectCode title semester branchCodes")
    .lean();

  const subjectMap = new Map(
    subjects.map((subject) => [
      subject.subjectId,
      subject
    ])
  );

  const data = teachers.map((teacher) => ({
    id: teacher._id,
    username: teacher.username,
    assignedSemesters: teacher.assignedSemesters || [],
    assignedSubjects: (teacher.assignedSubjects || [])
      .map((id) => subjectMap.get(id))
      .filter(Boolean),
    createdAt: teacher.createdAt
  }));

  res.status(200).json(
    new ApiResponse(200, data, "Teachers fetched successfully")
  );
});

const getTeacherAssignments = asyncHandler(async (req, res) => {
  const teacher = await User.findById(req.auth.sub)
    .select("username assignedSemesters assignedSubjects")
    .lean();

  if (!teacher) {
    throw new ApiError(404, "Teacher not found");
  }

  const semesterNumbers = teacher.assignedSemesters || [];

  const subjects = await Subject.find({
    isActive: true,
    subjectId: {
      $in: teacher.assignedSubjects || []
    }
  })
    .sort({ semester: 1, title: 1 })
    .lean();

  res.status(200).json(
    new ApiResponse(
      200,
      {
        username: teacher.username,
        assignedSemesters: semesterNumbers,
        assignedSubjects: subjects
      },
      "Teacher assignments fetched"
    )
  );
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
  getTeacherAssignments
};
