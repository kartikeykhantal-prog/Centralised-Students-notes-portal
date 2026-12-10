import mongoose from "mongoose";
import {
  Assignment,
  AssignmentSubmission,
  Subject,
  User
} from "../models.js";
import { ApiError } from "../utils/apiError.js";
import Notification from "../models/Notification.js";
import { notifyStudentsForAcademicTarget } from "../services/notificationService.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary
} from "../config/cloudinary.js";

const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const getSubject = async (subjectId) => {
  if (!subjectId || !/^[a-zA-Z0-9_-]{1,64}$/.test(subjectId)) {
    throw new ApiError(400, "A valid subject ID is required");
  }

  const subject = await Subject.findOne({
    subjectId,
    isActive: true
  }).lean();

  if (!subject) {
    throw new ApiError(404, "Subject not found or inactive");
  }

  return subject;
};

const getSubjectBranches = (subject) => {
  if (subject.branchCodes?.length) {
    return subject.branchCodes.map((code) => String(code).toUpperCase());
  }

  return subject.branch
    ? [String(subject.branch).toUpperCase()]
    : [];
};

const teacherCanAccessSubject = async (userId, subject) => {
  const teacher = await User.findById(userId)
    .select("role assignedSubjects assignedSemesters teachingAssignments")
    .lean();

  if (!teacher || teacher.role !== "teacher") return false;

  const subjectBranches = getSubjectBranches(subject);

  if (teacher.teachingAssignments?.length) {
    return teacher.teachingAssignments.some((assignment) =>
      Number(assignment.semester) === Number(subject.semester) &&
      (assignment.branches || []).some((branch) =>
        subjectBranches.includes(String(branch.branchCode).toUpperCase()) &&
        (branch.subjects || []).some(
          (id) => String(id) === String(subject.subjectId)
        )
      )
    );
  }

  return (
    (teacher.assignedSubjects || []).map(String).includes(subject.subjectId) &&
    (teacher.assignedSemesters || []).map(Number).includes(Number(subject.semester))
  );
};

const assertStudentCanAccessSubject = async (userId, subject) => {
  const student = await User.findById(userId)
    .select("role branch currentSemester name username")
    .lean();

  if (!student || student.role !== "student") {
    throw new ApiError(403, "Student account not found");
  }

  const branch = String(student.branch || "").toUpperCase();
  const currentSemester = Number(student.currentSemester);

  if (!branch || !Number.isInteger(currentSemester)) {
    throw new ApiError(403, "Your branch or semester is not configured");
  }

  const firstSemester = Math.floor((currentSemester - 1) / 2) * 2 + 1;
  const allowedSemesters = [firstSemester, firstSemester + 1];

  if (!allowedSemesters.includes(Number(subject.semester))) {
    throw new ApiError(403, "This subject is not available in your current academic year");
  }

  const subjectBranches = getSubjectBranches(subject);

  if (!subjectBranches.includes(branch)) {
    throw new ApiError(403, "This subject is not available for your branch");
  }

  return student;
};

const assertUserCanAccessSubject = async (req, subject) => {
  if (["admin", "superadmin"].includes(req.auth.role)) return null;

  if (req.auth.role === "student") {
    return assertStudentCanAccessSubject(req.auth.sub, subject);
  }

  if (req.auth.role === "teacher") {
    if (!await teacherCanAccessSubject(req.auth.sub, subject)) {
      throw new ApiError(403, "You are not assigned to this subject");
    }
    return null;
  }

  throw new ApiError(403, "You are not allowed to access assignments");
};

const uploadAttachment = async (file, subjectId) => {
  if (!file) return null;

  const result = await uploadToCloudinary(file, `assignments/${subjectId}`);

  return {
    fileName: file.originalname,
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: result.resource_type
  };
};

const removeAttachment = async (attachment) => {
  if (!attachment?.publicId) return;

  try {
    await deleteFromCloudinary(
      attachment.publicId,
      attachment.resourceType || "raw"
    );
  } catch (error) {
    console.error("Unable to remove assignment attachment:", error.message);
  }
};

const serializeAssignment = (assignment, submission = null) => ({
  id: String(assignment._id),
  subjectId: assignment.subjectId,
  subjectCode: assignment.subjectCode,
  subjectTitle: assignment.subjectTitle,
  semester: assignment.semester,
  branchCodes: assignment.branchCodes,
  title: assignment.title,
  description: assignment.description,
  dueDate: assignment.dueDate,
  attachment: assignment.attachment || null,
  createdBy: assignment.createdBy,
  createdByName: assignment.createdByName,
  createdAt: assignment.createdAt,
  updatedAt: assignment.updatedAt,
  submission: submission
    ? {
        id: String(submission._id),
        answerText: submission.answerText,
        attachment: submission.attachment || null,
        submittedAt: submission.submittedAt,
        status: submission.status,
        feedback: submission.feedback,
        grade: submission.grade
      }
    : null
});

export const listAssignments = asyncHandler(async (req, res) => {
  const subject = await getSubject(req.query.subject);
  await assertUserCanAccessSubject(req, subject);

  const assignments = await Assignment.find({
    subjectId: subject.subjectId,
    isPublished: true
  }).sort({ dueDate: 1, createdAt: -1 }).lean();

  if (req.auth.role === "student") {
    const submissions = await AssignmentSubmission.find({
      assignmentId: { $in: assignments.map((item) => item._id) },
      studentId: String(req.auth.sub)
    }).lean();

    const submissionMap = new Map(
      submissions.map((item) => [String(item.assignmentId), item])
    );

    return res.json({
      success: true,
      data: assignments.map((item) =>
        serializeAssignment(item, submissionMap.get(String(item._id)))
      )
    });
  }

  res.json({
    success: true,
    data: assignments.map((item) => serializeAssignment(item))
  });
});

export const createAssignment = asyncHandler(async (req, res) => {
  const subject = await getSubject(req.query.subject);
  await assertUserCanAccessSubject(req, subject);

  const title = String(req.body.title || "").trim();
  const description = String(req.body.description || "").trim();
  const dueDate = new Date(req.body.dueDate);

  if (!title || title.length > 160) {
    throw new ApiError(400, "Enter an assignment title (maximum 160 characters)");
  }

  if (!description || description.length > 10000) {
    throw new ApiError(400, "Enter assignment instructions (maximum 10,000 characters)");
  }

  if (!req.body.dueDate || Number.isNaN(dueDate.getTime())) {
    throw new ApiError(400, "Select a valid due date and time");
  }

  if (dueDate <= new Date()) {
    throw new ApiError(400, "The due date must be in the future");
  }

  let attachment = null;

  try {
    attachment = await uploadAttachment(req.file, subject.subjectId);

    const assignment = await Assignment.create({
      subjectId: subject.subjectId,
      subjectCode: subject.subjectCode,
      subjectTitle: subject.title,
      semester: subject.semester,
      branchCodes: getSubjectBranches(subject),
      title,
      description,
      dueDate,
      attachment,
      createdBy: String(req.auth.sub),
      createdByName: req.auth.teacherName || req.auth.username || req.auth.role,
      isPublished: true
    });

    // Assignment is already saved and published; notification failures must
    // not turn a successful assignment creation into a failed API response.
    try {
      await notifyStudentsForAcademicTarget({
        branchCodes: getSubjectBranches(subject),
        semester: subject.semester,
        type: "assignment",
        title: "New assignment published",
        message: `A new assignment, "${title}", is available for ${subject.title || subject.subjectCode}.`,
        link: "/notes"
      });
    } catch (notificationError) {
      console.warn("[NOTIFICATIONS] Could not notify students about assignment:", notificationError.message);
    }

    return res.status(201).json({
      success: true,
      message: "Assignment created successfully",
      data: serializeAssignment(assignment)
    });
  } catch (error) {
    if (attachment) await removeAttachment(attachment);
    throw error;
  }
});

export const updateAssignment = asyncHandler(async (req, res) => {
  const subject = await getSubject(req.query.subject);
  await assertUserCanAccessSubject(req, subject);

  if (!mongoose.isValidObjectId(req.params.assignmentId)) {
    throw new ApiError(400, "Invalid assignment ID");
  }

  const assignment = await Assignment.findOne({
    _id: req.params.assignmentId,
    subjectId: subject.subjectId
  });

  if (!assignment) throw new ApiError(404, "Assignment not found");

  if (
    req.auth.role === "teacher" &&
    assignment.createdBy !== String(req.auth.sub)
  ) {
    throw new ApiError(403, "You can edit only assignments you created");
  }

  const title = String(req.body.title ?? assignment.title).trim();
  const description = String(req.body.description ?? assignment.description).trim();
  const dueDate = new Date(req.body.dueDate ?? assignment.dueDate);

  if (!title || title.length > 160) {
    throw new ApiError(400, "Enter a valid assignment title");
  }

  if (!description || description.length > 10000) {
    throw new ApiError(400, "Enter valid assignment instructions");
  }

  if (Number.isNaN(dueDate.getTime())) {
    throw new ApiError(400, "Select a valid due date");
  }

  let newAttachment = null;

  try {
    if (req.file) {
      newAttachment = await uploadAttachment(req.file, subject.subjectId);
    }

    const oldAttachment = assignment.attachment;

    assignment.title = title;
    assignment.description = description;
    assignment.dueDate = dueDate;
    assignment.updatedAt = new Date();

    if (newAttachment) assignment.attachment = newAttachment;

    await assignment.save();

    if (newAttachment && oldAttachment?.publicId) {
      await removeAttachment(oldAttachment);
    }

    return res.json({
      success: true,
      message: "Assignment updated successfully",
      data: serializeAssignment(assignment)
    });
  } catch (error) {
    if (newAttachment) await removeAttachment(newAttachment);
    throw error;
  }
});

export const deleteAssignment = asyncHandler(async (req, res) => {
  const subject = await getSubject(req.query.subject);
  await assertUserCanAccessSubject(req, subject);

  if (!mongoose.isValidObjectId(req.params.assignmentId)) {
    throw new ApiError(400, "Invalid assignment ID");
  }

  const assignment = await Assignment.findOne({
    _id: req.params.assignmentId,
    subjectId: subject.subjectId
  });

  if (!assignment) throw new ApiError(404, "Assignment not found");

  if (
    req.auth.role === "teacher" &&
    assignment.createdBy !== String(req.auth.sub)
  ) {
    throw new ApiError(403, "You can delete only assignments you created");
  }

  const submissions = await AssignmentSubmission.find({
    assignmentId: assignment._id
  }).lean();

  await Promise.all(
    submissions.map((item) => removeAttachment(item.attachment))
  );

  await AssignmentSubmission.deleteMany({ assignmentId: assignment._id });
  await assignment.deleteOne();
  await removeAttachment(assignment.attachment);

  res.json({ success: true, message: "Assignment deleted successfully" });
});

export const submitAssignment = asyncHandler(async (req, res) => {
  if (req.auth.role !== "student") {
    throw new ApiError(403, "Only students can submit assignments");
  }

  if (!mongoose.isValidObjectId(req.params.assignmentId)) {
    throw new ApiError(400, "Invalid assignment ID");
  }

  const assignment = await Assignment.findById(req.params.assignmentId).lean();

  if (!assignment || !assignment.isPublished) {
    throw new ApiError(404, "Assignment not found");
  }

  const subject = await getSubject(assignment.subjectId);
  const student = await assertStudentCanAccessSubject(req.auth.sub, subject);

  const answerText = String(req.body.answerText || "").trim();

  if (answerText.length > 20000) {
    throw new ApiError(400, "Written answer must be 20,000 characters or fewer");
  }

  if (!answerText && !req.file) {
    throw new ApiError(400, "Write an answer or attach a file before submitting");
  }

  const now = new Date();
  const existing = await AssignmentSubmission.findOne({
    assignmentId: assignment._id,
    studentId: String(req.auth.sub)
  });

  if (existing?.status === "reviewed") {
    throw new ApiError(400, "This submission has already been reviewed and cannot be changed");
  }

  let newAttachment = null;

  try {
    if (req.file) {
      newAttachment = await uploadAttachment(req.file, subject.subjectId);
    }

    const previousAttachment = existing?.attachment;

    const submission = await AssignmentSubmission.findOneAndUpdate(
      {
        assignmentId: assignment._id,
        studentId: String(req.auth.sub)
      },
      {
        $set: {
          subjectId: subject.subjectId,
          studentName: student.name || student.username,
          studentUsername: student.username,
          answerText,
          ...(newAttachment ? { attachment: newAttachment } : {}),
          submittedAt: now,
          status: now > new Date(assignment.dueDate) ? "late" : "submitted",
          feedback: "",
          grade: "",
          reviewedAt: null,
          reviewedBy: null
        },
        $setOnInsert: {
          assignmentId: assignment._id,
          studentId: String(req.auth.sub)
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    if (newAttachment && previousAttachment?.publicId) {
      await removeAttachment(previousAttachment);
    }

    try {
      await Notification.create({
        recipientId: String(assignment.createdBy),
        recipientRole: assignment.createdBy === "admin" ? "admin" : (await User.findById(assignment.createdBy).select("role").lean())?.role || "teacher",
        type: "submission",
        title: "New assignment submission",
        message: `${student.name || student.username} submitted ${assignment.title}.`,
        link: assignment.createdBy === "admin" ? "/admin-dashboard" : "/teacher-subjects"
      });
    } catch (notificationError) {
      console.warn("[NOTIFICATIONS] Could not notify assignment creator:", notificationError.message);
    }

    return res.status(200).json({
      success: true,
      message: submission.status === "late"
        ? "Assignment submitted after the due date"
        : "Assignment submitted successfully",
      data: {
        id: String(submission._id),
        submittedAt: submission.submittedAt,
        status: submission.status,
        answerText: submission.answerText,
        attachment: submission.attachment || null
      }
    });
  } catch (error) {
    if (newAttachment) await removeAttachment(newAttachment);
    throw error;
  }
});

export const listSubmissions = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.assignmentId)) {
    throw new ApiError(400, "Invalid assignment ID");
  }

  const assignment = await Assignment.findOne({
    _id: req.params.assignmentId,
    subjectId: req.query.subject
  }).lean();

  if (!assignment) throw new ApiError(404, "Assignment not found");

  const submissions = await AssignmentSubmission.find({
    assignmentId: assignment._id
  }).sort({ submittedAt: -1 }).lean();

  res.json({
    success: true,
    data: submissions.map((item) => ({
      id: String(item._id),
      studentName: item.studentName,
      studentUsername: item.studentUsername,
      answerText: item.answerText,
      attachment: item.attachment || null,
      submittedAt: item.submittedAt,
      status: item.status,
      feedback: item.feedback,
      grade: item.grade
    }))
  });
});

export const reviewSubmission = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.assignmentId) ||
      !mongoose.isValidObjectId(req.params.submissionId)) {
    throw new ApiError(400, "Invalid assignment or submission ID");
  }

  const assignment = await Assignment.findOne({
    _id: req.params.assignmentId,
    subjectId: req.query.subject
  }).lean();

  if (!assignment) throw new ApiError(404, "Assignment not found");

  const feedback = String(req.body.feedback || "").trim();
  const grade = String(req.body.grade || "").trim();

  if (feedback.length > 5000 || grade.length > 50) {
    throw new ApiError(400, "Feedback or grade is too long");
  }

  const submission = await AssignmentSubmission.findOneAndUpdate(
    {
      _id: req.params.submissionId,
      assignmentId: assignment._id
    },
    {
      $set: {
        feedback,
        grade,
        status: "reviewed",
        reviewedAt: new Date(),
        reviewedBy: String(req.auth.sub)
      }
    },
    { new: true }
  );

  if (!submission) throw new ApiError(404, "Submission not found");

  try {
    await Notification.create({
      recipientId: String(submission.studentId),
      recipientRole: "student",
      type: "feedback",
      title: "Your assignment was reviewed",
      message: grade ? `Your submission received grade: ${grade}.` : "Your teacher has reviewed your assignment submission.",
      link: "/notes"
    });
  } catch (notificationError) {
    console.warn("[NOTIFICATIONS] Could not notify student about review:", notificationError.message);
  }

  res.json({
    success: true,
    message: "Submission reviewed successfully",
    data: {
      id: String(submission._id),
      status: submission.status,
      feedback: submission.feedback,
      grade: submission.grade
    }
  });
});
