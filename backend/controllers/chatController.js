import { Subject, User } from "../models.js";
import { validateSubject } from "../middleware/upload.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AIServiceError, generateImage } from "../utils/aiService.js";
import { getAIChatAnswer } from "../services/aiService.js";

const chat = asyncHandler(async (req, res) => {
  const { subject, messages } = req.body || {};

  try {
    validateSubject(subject);
  } catch {
    throw new ApiError(400, "Invalid subject");
  }

  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 12) {
    throw new ApiError(400, "Please provide between 1 and 12 chat messages");
  }

  const safeMessages = messages
    .filter((message) =>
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

  const subjectRecord = await Subject.findOne({
    subjectId: subject,
    isActive: true
  }).lean();

  if (!subjectRecord) {
    throw new ApiError(404, "Subject not found or inactive");
  }

  if (req.auth.role === "teacher") {
    const teacher = await User.findById(req.auth.sub)
      .select("role assignedSubjects assignedSemesters")
      .lean();

    if (!teacher || teacher.role !== "teacher") {
      throw new ApiError(403, "Teacher account is unavailable");
    }

    const hasSubjectAssignment =
      (teacher.assignedSubjects || []).includes(subject);

    const hasSemesterAssignment =
      (teacher.assignedSemesters || []).includes(subjectRecord.semester);

    if (!hasSubjectAssignment && !hasSemesterAssignment) {
      throw new ApiError(403, "You are not assigned to this subject");
    }
  } else if (!["student", "admin", "superadmin"].includes(req.auth.role)) {
    throw new ApiError(403, "Access to chat is not permitted");
  }

  try {
    const result = await getAIChatAnswer({
      semester: subjectRecord.semester,
      subjectCode: subjectRecord.subjectCode,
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
    console.error("AI chat request failed:", error.message);
    throw new ApiError(502, "AI chat service is temporarily unavailable. Please try again.");
  }
});

const image = asyncHandler(async (req, res) => {
  const { subject, prompt } = req.body || {};

  try {
    validateSubject(subject);
  } catch {
    throw new ApiError(400, "Invalid subject");
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new ApiError(400, "An image prompt is required");
  }

  let image;
  try {
    image = await generateImage({ subject, prompt });
  } catch (error) {
    if (error instanceof AIServiceError) {
      throw new ApiError(error.status, error.message);
    }
    throw error;
  }

  res.json({ image });
});

export { chat, image };
