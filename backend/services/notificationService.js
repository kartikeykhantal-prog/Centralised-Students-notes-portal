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
  const branches = [...new Set(
    (branchCodes || [])
      .map((value) => String(value || "").trim().toUpperCase())
      .filter(Boolean)
  )];
  const targetSemester = Number(semester);

  if (
    !branches.length ||
    !Number.isInteger(targetSemester) ||
    targetSemester < 1 ||
    targetSemester > 8
  ) {
    console.warn("[NOTIFICATIONS] Invalid academic target", {
      branches,
      semester
    });
    return 0;
  }

  // Keep the same two-semester academic-year visibility as the student portal.
  const firstSemester = Math.floor((targetSemester - 1) / 2) * 2 + 1;
  const visibleSemesters = [firstSemester, firstSemester + 1];

  // Normalize legacy branch/semester values at query time too. Older student
  // records may contain lowercase/space-padded branches or string semesters.
  const students = await User.find({
    role: "student",
    $expr: {
      $and: [
        {
          $in: [
            {
              $toUpper: {
                $trim: {
                  input: { $ifNull: ["$branch", ""] }
                }
              }
            },
            branches
          ]
        },
        {
          $in: [
            {
              $convert: {
                input: "$currentSemester",
                to: "int",
                onError: -1,
                onNull: -1
              }
            },
            visibleSemesters
          ]
        }
      ]
    }
  }).select("_id role").lean();

  if (!students.length) {
    console.warn("[NOTIFICATIONS] No matching students for academic target", {
      branches,
      semester: targetSemester,
      visibleSemesters
    });
    return 0;
  }

  await Notification.insertMany(students.map((student) => ({
    recipientId: String(student._id),
    recipientRole: "student",
    type,
    title,
    message,
    link
  })));

  console.info("[NOTIFICATIONS] Student notifications created", {
    type,
    branches,
    semester: targetSemester,
    recipientCount: students.length
  });

  return students.length;
};
