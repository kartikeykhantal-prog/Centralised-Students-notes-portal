import { User } from "../models.js";
import Notification from "../models/Notification.js";

export const notifyStudentsForAcademicTarget = async ({
  branchCodes,
  semester,
  type,
  title,
  message,
  link = ""
}) => {
  const branches = [...new Set((branchCodes || []).map((value) => String(value).toUpperCase()).filter(Boolean))];
  const targetSemester = Number(semester);

  if (!branches.length || !Number.isInteger(targetSemester) || targetSemester < 1 || targetSemester > 8) {
    return 0;
  }

  // Match the same two-semester academic-year visibility used by the student portal.
  const firstSemester = Math.floor((targetSemester - 1) / 2) * 2 + 1;
  const students = await User.find({
    role: "student",
    branch: { $in: branches },
    currentSemester: { $in: [firstSemester, firstSemester + 1] }
  }).select("_id role").lean();

  if (!students.length) return 0;

  await Notification.insertMany(students.map((student) => ({
    recipientId: String(student._id),
    recipientRole: "student",
    type,
    title,
    message,
    link
  })));

  return students.length;
};
