
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import { Readable } from "node:stream";

import { AuthorizedStudent, Branch } from "../models.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const REQUIRED_HEADERS = [
  "usn",
  "name",
  "branch",
  "admissionyear",
  "currentsemester"
];

const normalizeCell = (value) => {
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    if ("text" in value) return String(value.text).trim();
    if ("result" in value) return String(value.result ?? "").trim();
  }

  return String(value).trim();
};

const parseBoolean = (value, rowNumber) => {
  const normalized = normalizeCell(value).toLowerCase();

  if (["true", "yes", "1"].includes(normalized)) return true;
  if (["false", "no", "0"].includes(normalized)) return false;

  throw new ApiError(
    400,
    `Invalid isAuthorized value in row ${rowNumber}. Use true or false.`
  );
};

const parseStudentRows = (worksheet) => {
  if (!worksheet || worksheet.rowCount < 2) {
    throw new ApiError(400, "The uploaded file contains no student records.");
  }

  const headers = worksheet.getRow(1).values
    .slice(1)
    .map((value) => normalizeCell(value).toLowerCase());

  if (new Set(headers).size !== headers.length) {
    throw new ApiError(400, "The file contains duplicate column headers.");
  }

  const missingHeaders = REQUIRED_HEADERS.filter(
    (header) => !headers.includes(header)
  );

  if (missingHeaders.length > 0) {
    throw new ApiError(
      400,
      `Missing required columns: ${missingHeaders.join(", ")}`
    );
  }

  const students = [];
  const seenUSNs = new Set();

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const values = row.values.slice(1);

    if (values.every((value) => normalizeCell(value) === "")) {
      return;
    }

    const record = {};

    headers.forEach((header, index) => {
      record[header] = normalizeCell(values[index]);
    });

    const usn = record.usn.toUpperCase();
    const name = record.name;
    const branch = record.branch.toUpperCase();
    const admissionYear = Number(record.admissionyear);
    const currentSemester = Number(record.currentsemester);

    if (!usn || !name || !branch) {
      throw new ApiError(
        400,
        `USN, name and branch are required in row ${rowNumber}.`
      );
    }

    if (
      !/^\d{4}$/.test(record.admissionyear) ||
      !Number.isInteger(admissionYear)
    ) {
      throw new ApiError(
        400,
        `Invalid admissionYear in row ${rowNumber}.`
      );
    }

    if (
      !Number.isInteger(currentSemester) ||
      currentSemester < 1 ||
      currentSemester > 8
    ) {
      throw new ApiError(
        400,
        `Invalid currentSemester in row ${rowNumber}. Use 1 to 8.`
      );
    }

    if (seenUSNs.has(usn)) {
      throw new ApiError(
        400,
        `Duplicate USN ${usn} found in the uploaded file.`
      );
    }

    seenUSNs.add(usn);

    const student = {
      usn,
      name,
      branch,
      admissionYear,
      currentSemester
    };

    if (record.isauthorized !== undefined && record.isauthorized !== "") {
      student.isAuthorized = parseBoolean(
        record.isauthorized,
        rowNumber
      );
    }

    students.push(student);
  });

  if (students.length === 0) {
    throw new ApiError(400, "No valid student records were found.");
  }

  return students;
};

const uploadAuthorizedStudents = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "Please upload a CSV or XLSX file.");
  }

  const extension = req.file.originalname
    .split(".")
    .pop()
    .toLowerCase();

  const workbook = new ExcelJS.Workbook();

  if (extension === "xlsx") {
    await workbook.xlsx.load(req.file.buffer);
  } else if (extension === "csv") {
    await workbook.csv.read(Readable.from([req.file.buffer]));
  } else {
    throw new ApiError(400, "Only CSV and XLSX files are allowed.");
  }

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new ApiError(400, "The uploaded file has no worksheet.");
  }

  // Validate all rows before making database changes.
  const students = parseStudentRows(worksheet);

  // Validate branch codes against active branches in MongoDB.
  const activeBranches = await Branch.find({ isActive: true })
    .select("code")
    .lean();

  const validBranchCodes = new Set(
    activeBranches.map((branch) => branch.code.toUpperCase())
  );

  const invalidStudent = students.find(
    (student) => !validBranchCodes.has(student.branch)
  );

  if (invalidStudent) {
    throw new ApiError(
      400,
      `Invalid or inactive branch code: ${invalidStudent.branch}. Check Branch Management.`
    );
  }

  const session = await mongoose.startSession();

  let importedCount = 0;
  let reauthorizedCount = 0;
  let unauthorizedCount = 0;

  try {
    await session.withTransaction(async () => {
      const operations = students.map((student) => {
        const { isAuthorized, ...studentFields } = student;

        const update = {
          $set: studentFields
        };

        if (isAuthorized !== undefined) {
          update.$set.isAuthorized = isAuthorized;
        } else {
          update.$setOnInsert = { isAuthorized: true };
        }

        return {
          updateOne: {
            filter: { usn: student.usn },
            update,
            upsert: true
          }
        };
      });

      const result = await AuthorizedStudent.bulkWrite(
        operations,
        { session, ordered: true }
      );

      importedCount = result.upsertedCount + result.modifiedCount;

      const records = await AuthorizedStudent.find({
        usn: { $in: students.map((student) => student.usn) }
      }).session(session).lean();

      reauthorizedCount = records.filter(
        (record) => record.isAuthorized === true
      ).length;

      unauthorizedCount = records.filter(
        (record) => record.isAuthorized === false
      ).length;
    });
  } finally {
    await session.endSession();
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        totalRows: students.length,
        upsertedOrUpdated: importedCount,
        authorizedStudents: reauthorizedCount,
        unauthorizedStudents: unauthorizedCount
      },
      "Student list imported successfully."
    )
  );
});



const getAuthorizedStudents = asyncHandler(async (req, res) => {
  const students = await AuthorizedStudent.find({})
    .select("usn name branch admissionYear currentSemester isAuthorized")
    .sort({ branch: 1, usn: 1 })
    .lean();
    console.log("Student roster fetched from MongoDB:", students.length);

  return res.status(200).json(
    new ApiResponse(200, {
      totalStudents: students.length,
      students
    }, "Student roster fetched successfully.")
  );
});

export { uploadAuthorizedStudents, getAuthorizedStudents };