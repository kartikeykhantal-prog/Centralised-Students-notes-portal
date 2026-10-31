import "../config/loadEnvironment.js";

import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { Semester, Subject } from "../models.js";

const existingSubjects = [
  { id: "subject1", code: "LEGACY-SUBJECT1", title: "Multivariate Calculus, Statistics And Numerical Methods" },
  { id: "subject2", code: "LEGACY-SUBJECT2", title: "Smart Materials For Emerging Technology" },
  { id: "subject3", code: "LEGACY-SUBJECT3", title: "Introduction To AI And Applications" },
  { id: "subject4", code: "LEGACY-SUBJECT4", title: "Introduction To Electrical Engineering" },
  { id: "subject5", code: "LEGACY-SUBJECT5", title: "Python Programming" },
  { id: "subject6", code: "LEGACY-SUBJECT6", title: "Communication Skills" },
  { id: "subject7", code: "LEGACY-SUBJECT7", title: "Indian Constitution And Engineering Ethics" }
];

const migrateAcademicData = async () => {
  try {
    await connectDatabase();

    for (let number = 1; number <= 8; number += 1) {
      await Semester.updateOne(
        { number },
        { $setOnInsert: { number, title: `Semester ${number}`, isActive: true } },
        { upsert: true }
      );
    }

    for (const subject of existingSubjects) {
      await Subject.updateOne(
        { subjectId: subject.id },
        {
          $setOnInsert: {
            subjectId: subject.id,
            subjectCode: subject.code,
            title: subject.title,
            semester: 2,
            isActive: true
          }
        },
        { upsert: true }
      );
    }

    console.log("Academic data migration completed.");
    console.log("Semesters checked: 8");
    console.log("Legacy subjects checked: 7");
  } catch (error) {
    console.error("Academic data migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrateAcademicData();
