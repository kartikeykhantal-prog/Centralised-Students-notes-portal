
import { Subject, User } from "../models.js";
import { validateSubject } from "../middleware/upload.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  AIServiceError,
  generateImage
} from "../utils/aiService.js";
import {
  getAIChatAnswer,
  getAIGeneralChatAnswer
} from "../services/aiService.js";

const getSubjectBranches = (subject) =>
  subject.branchCodes?.length
    ? subject.branchCodes.map((code) => String(code).toUpperCase())
    : subject.branch
      ? [String(subject.branch).toUpperCase()]
      : [];

const verifySubjectAccess = async (req, subject) => {
  const role = req.auth.role;

  if (["admin", "superadmin"].includes(role)) {
    return;
  }

  const user = await User.findById(req.auth.sub)
    .select(
      "role branch currentSemester assignedSubjects assignedSemesters teachingAssignments"
    )
    .lean();

  if (!user) {
    throw new ApiError(403, "User account is unavailable");
  }

  const subjectBranches = getSubjectBranches(subject);

  if (role === "teacher") {
    if (user.role !== "teacher") {
      throw new ApiError(403, "Teacher account is unavailable");
    }

    const assignments = user.teachingAssignments || [];

    if (assignments.length > 0) {
      const isAssigned = assignments.some(
        (assignment) =>
          Number(assignment.semester) === Number(subject.semester) &&
          (assignment.branches || []).some(
            (branch) =>
              subjectBranches.includes(
                String(branch.branchCode).toUpperCase()
              ) &&
              (branch.subjects || []).some(
                (id) => String(id) === String(subject.subjectId)
              )
          )
      );

      if (!isAssigned) {
        throw new ApiError(
          403,
          "You are not assigned to this subject"
        );
      }
    } else {
      // Compatibility for older teacher accounts.
      const isAssigned =
        (user.assignedSubjects || []).some(
          (id) => String(id) === String(subject.subjectId)
        ) &&
        (
          !user.assignedSemesters?.length ||
          user.assignedSemesters.includes(Number(subject.semester))
        );

      if (!isAssigned) {
        throw new ApiError(
          403,
          "You are not assigned to this subject"
        );
      }
    }

    return;
  }

  if (role === "student") {
    if (
      user.role !== "student" ||
      Number(user.currentSemester) !== Number(subject.semester) ||
      !subjectBranches.includes(String(user.branch).toUpperCase())
    ) {
      throw new ApiError(
        403,
        "This subject is not available to your account"
      );
    }

    return;
  }

  throw new ApiError(
    403,
    "Access to this subject is not permitted"
  );
};

const findActiveSubject = async (subjectId) => {
  try {
    validateSubject(subjectId);
  } catch {
    throw new ApiError(400, "Invalid subject ID");
  }

  const subject = await Subject.findOne({
    subjectId: subjectId.trim(),
    isActive: true
  }).lean();

  if (!subject) {
    throw new ApiError(404, "Subject not found or inactive");
  }

  return subject;
};

const chat = asyncHandler(async (req, res) => {
  const { subject: subjectId, messages } = req.body || {};

  const subject = await findActiveSubject(subjectId);
  await verifySubjectAccess(req, subject);

  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > 12
  ) {
    throw new ApiError(
      400,
      "Please provide between 1 and 12 chat messages"
    );
  }

  const safeMessages = messages
    .filter(
      (message) =>
        ["user", "assistant"].includes(message?.role) &&
        typeof message?.content === "string"
    )
    .map((message) => ({
      role: message.role,
      content: message.content.trim().slice(0, 2000)
    }))
    .filter((message) => message.content);

  const latestUserMessage = safeMessages
    .filter((message) => message.role === "user")
    .at(-1)?.content;

  if (!latestUserMessage) {
    throw new ApiError(400, "A student question is required");
  }

  try {
    const result = await getAIChatAnswer({
      semester: subject.semester,
      subjectCode: subject.subjectCode,
      subjectName: subject.title,
      moduleNumber: null,
      question: latestUserMessage
    });

    res.json({
      reply: result.answer,
      sources: result.sources || [],
      pyqInsights: result.pyqInsights || [],
      cached: result.cached || false
    });
  } catch (error) {
    console.error(
      "AI chat request failed:",
      error?.stack || error?.message || error
    );

    // TEMPORARY DIAGNOSTIC: remove the detailed message after debugging.
    throw new ApiError(
      502,
      `AI diagnostic: ${error?.message || "Unknown AI service error"}`
    );
  }
});

const generalChat = asyncHandler(async (req, res) => {
  const allowedRoles = [
    "student",
    "teacher",
    "admin",
    "superadmin"
  ];

  if (!allowedRoles.includes(req.auth.role)) {
    throw new ApiError(403, "AI assistant access is not permitted");
  }

  const { messages } = req.body || {};

  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > 12
  ) {
    throw new ApiError(
      400,
      "Please provide between 1 and 12 chat messages"
    );
  }

  const safeMessages = messages
    .filter(
      (message) =>
        ["user", "assistant"].includes(message?.role) &&
        typeof message?.content === "string"
    )
    .map((message) => ({
      role: message.role,
      content: message.content.trim().slice(0, 2000)
    }))
    .filter((message) => message.content);

  if (
    !safeMessages.length ||
    safeMessages[safeMessages.length - 1].role !== "user"
  ) {
    throw new ApiError(400, "A user question is required");
  }

  try {
    const result = await getAIGeneralChatAnswer(safeMessages);

    res.json({
      reply: result.answer
    });
  } catch (error) {
    console.error(
      "General AI chat request failed:",
      error?.stack || error?.message || error
    );

    throw new ApiError(
      502,
      "Unable to get an AI response. Please try again."
    );
  }
});


const image = asyncHandler(async (req, res) => {
  const { subject: subjectId, prompt } = req.body || {};

  const subject = await findActiveSubject(subjectId);
  await verifySubjectAccess(req, subject);

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new ApiError(400, "An image prompt is required");
  }

  let imageResult;

  try {
    imageResult = await generateImage({
      subject: subjectId,
      subjectTitle: subject.title,
      prompt
    });
  } catch (error) {
    if (error instanceof AIServiceError) {
      throw new ApiError(error.status, error.message);
    }

    throw error;
  }

  res.json({ image: imageResult });
});

export { chat, generalChat, image };
