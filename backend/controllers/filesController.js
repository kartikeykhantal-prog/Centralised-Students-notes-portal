
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

import { Note, Subject, User } from "../models.js";
import {
  deleteFromCloudinary,
  uploadToCloudinary
} from "../config/cloudinary.js";
import { validateSubject } from "../middleware/upload.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { queueMaterialForAI } from "../services/aiService.js";
import { notifyStudentsForAcademicTarget } from "../services/notificationService.js";

const logUpload = (message, details = {}) => {
  console.log(`[UPLOAD-DIAG] ${message}`, details);
};

const resolveSubject = async (subjectId) => {
  if (
    typeof subjectId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,80}$/.test(subjectId)
  ) {
    throw new ApiError(400, "Invalid subject");
  }

  const subject = await Subject.findOne({
    subjectId,
    isActive: true
  });

  if (subject) return subject;

  try {
    validateSubject(subjectId);
    return null;
  } catch {
    throw new ApiError(400, "Invalid subject");
  }
};

const extractNoteText = async (file) => {
  const fileName = (file.originalname || "").toLowerCase();

  const fileContents = Buffer.isBuffer(file.buffer)
    ? file.buffer
    : Buffer.from("");

  let text = "";

  if (!fileContents.length) return "";

  try {
    if (fileName.endsWith(".pdf")) {
      const parser = new PDFParse({
        data: fileContents
      });

      try {
        const result = await parser.getText();
        text = result.text || "";
      } finally {
        await parser.destroy();
      }
    } else if (fileName.endsWith(".docx")) {
      const result = await mammoth.extractRawText({
        buffer: fileContents
      });

      text = result.value || "";
    } else if (
      [".txt", ".md", ".csv", ".json"].some((ext) =>
        fileName.endsWith(ext)
      )
    ) {
      text = fileContents.toString("utf8");
    }
  } catch (error) {
    console.warn(
      "[UPLOAD-DIAG] Text extraction failed",
      {
        fileName: file.originalname,
        error: error.message,
        stack: error.stack
      }
    );
  }

  return text.replace(/\s+/g, " ").trim();
};

const uploadNotes = asyncHandler(async (req, res) => {
  const subjectId = req.query.subject;

  logUpload("Upload controller entered", {
    subject: subjectId,
    userId: req.auth?.sub,
    fileCount: req.files?.length || 0,
    files: (req.files || []).map((file) => ({
      name: file.originalname,
      size: file.size,
      mimeType: file.mimetype
    }))
  });

  // Stage 1: Check received files.
  if (!req.files || req.files.length === 0) {
    logUpload("FAILED: No files received");
    throw new ApiError(400, "No file selected");
  }

  // Stage 2: Resolve subject.
  logUpload("Resolving subject", {
    subject: subjectId
  });

  const subjectDetails =
    req.subject || await resolveSubject(subjectId);

  logUpload("Subject resolved", {
    found: Boolean(subjectDetails),
    subjectCode: subjectDetails?.subjectCode,
    semester: subjectDetails?.semester
  });

  // Stage 3: Validate upload fields.
  const moduleNumber = Number(
    req.body?.moduleNumber ?? 1
  );

  const materialType =
    req.body?.materialType ?? "note";

  let displayTitles = [];
  try {
    displayTitles = JSON.parse(req.body?.displayTitles || "[]");
  } catch {
    throw new ApiError(400, "Invalid material titles");
  }

  if (
    !Array.isArray(displayTitles) ||
    displayTitles.length !== req.files.length ||
    displayTitles.some((title) =>
      typeof title !== "string" || !title.trim() || title.trim().length > 100
    )
  ) {
    throw new ApiError(400, "Enter a title of up to 100 characters for every selected file");
  }

  displayTitles = displayTitles.map((title) => title.trim());

  logUpload("Validating upload fields", {
    moduleNumber,
    materialType,
    titledFileCount: displayTitles.length
  });

  if (
    !Number.isInteger(moduleNumber) ||
    moduleNumber < 1 ||
    moduleNumber > 5
  ) {
    throw new ApiError(
      400,
      "Module number must be between 1 and 5"
    );
  }

  if (
    !["note", "question_bank", "pyq"].includes(materialType)
  ) {
    throw new ApiError(400, "Invalid material type");
  }

  // Stage 4: Find and verify uploader.
  logUpload("Looking up uploader", {
    userId: req.auth?.sub,
    role: req.auth?.role
  });

  // The environment-based admin is not stored in MongoDB.
  // Other users, including database-backed superadmins,
  // are verified normally.
  const isEnvironmentAdmin =
    req.auth?.role === "admin" &&
    req.auth?.sub === "admin";

  const uploader = isEnvironmentAdmin
    ? {
        name: req.auth.username || "Admin",
        username: req.auth.username || "admin",
        role: "admin"
      }
    : await User.findById(req.auth.sub)
        .select("name username role")
        .lean();

  if (!uploader) {
    throw new ApiError(
      403,
      "Uploader account could not be verified"
    );
  }

  logUpload("Uploader found", {
    role: uploader.role
  });

  const branchCode =
    subjectDetails?.branchCodes?.[0] ||
    subjectDetails?.branch ||
    "";

  const uploadedFiles = [];
  const savedFileIds = [];
  const savedNotes = [];

  // Stage 5: Upload to Cloudinary, extract text and save notes.
  try {
    for (const file of req.files) {
      logUpload("Starting Cloudinary upload", {
        fileName: file.originalname,
        fileSize: file.size,
        subject: subjectId
      });

      const cloudFile = await uploadToCloudinary(
        file,
        subjectId
      );

      uploadedFiles.push(cloudFile);

      logUpload("Cloudinary upload successful", {
        publicId: cloudFile.public_id,
        resourceType: cloudFile.resource_type,
        hasSecureUrl: Boolean(cloudFile.secure_url)
      });

      // Stage 6: Extract text.
      logUpload("Starting text extraction", {
        fileName: file.originalname
      });

      const noteText = await extractNoteText(file);

      logUpload("Text extraction completed", {
        fileName: file.originalname,
        extractedCharacters: noteText.length
      });

      // Stage 7: Save note in MongoDB.
      logUpload("Starting MongoDB note creation", {
        fileName: file.originalname,
        subject: subjectId
      });

      const savedNote = await Note.create({
        fileName: cloudFile.public_id,
        originalName: file.originalname,
        displayTitle: displayTitles[savedNotes.length],
        noteText: noteText.slice(0, 200000),
        url: cloudFile.secure_url,
        publicId: cloudFile.public_id,
        resourceType: cloudFile.resource_type,
        subject: subjectId,
        semester: subjectDetails?.semester,
        subjectCode: subjectDetails?.subjectCode,
        branchCode,
        moduleNumber,
        materialType,
        uploadedBy: String(req.auth.sub),
        uploadedByName:
          uploader.name || uploader.username,
        uploadedByRole: uploader.role
      });

      savedNotes.push(savedNote);
      savedFileIds.push(cloudFile.public_id);

      logUpload("MongoDB note creation successful", {
        noteId: String(savedNote._id),
        publicId: cloudFile.public_id
      });
    }
  } catch (error) {
    logUpload("UPLOAD PROCESS FAILED - starting rollback", {
      errorName: error.name,
      errorMessage: error.message,
      errorCode: error.code,
      stack: error.stack
    });

    // Roll back saved MongoDB records.
    if (savedFileIds.length > 0) {
      try {
        await Note.deleteMany({
          publicId: { $in: savedFileIds }
        });

        logUpload("MongoDB rollback completed");
      } catch (cleanupError) {
        console.error(
          "[UPLOAD-DIAG] MongoDB rollback failed",
          cleanupError
        );
      }
    }

    // Roll back Cloudinary uploads.
    for (const cloudFile of uploadedFiles) {
      try {
        await deleteFromCloudinary(
          cloudFile.public_id,
          cloudFile.resource_type
        );

        logUpload("Cloudinary rollback completed", {
          publicId: cloudFile.public_id
        });
      } catch (cleanupError) {
        console.error(
          "[UPLOAD-DIAG] Cloudinary rollback failed",
          {
            publicId: cloudFile.public_id,
            error: cleanupError.message
          }
        );
      }
    }

    throw error;
  }

  // Stage 8: Queue AI indexing.
  let aiQueued = 0;

  for (const note of savedNotes) {
    if (
      !note.originalName.toLowerCase().endsWith(".pdf") ||
      !note.semester ||
      !note.subjectCode
    ) {
      continue;
    }

    try {
      logUpload("Starting AI indexing queue", {
        noteId: String(note._id),
        subjectCode: note.subjectCode
      });

      await queueMaterialForAI({
        materialId: note._id.toString(),
        cloudinaryUrl: note.url,
        semester: note.semester,
        subjectCode: note.subjectCode,
        moduleNumber: note.moduleNumber,
        type: note.materialType
      });

      aiQueued += 1;

      logUpload("AI indexing queued", {
        noteId: String(note._id)
      });
    } catch (error) {
      console.warn(
        "[UPLOAD-DIAG] AI indexing could not be queued",
        {
          fileName: note.originalName,
          error: error.message,
          stack: error.stack
        }
      );
    }
  }

  // Notify students in the matching branch and academic year.
  try {
    const branchCodes = subjectDetails?.branchCodes?.length
      ? subjectDetails.branchCodes
      : branchCode ? [branchCode] : [];
    const materialLabel = {
      note: "notes",
      pyq: "previous-year questions",
      question_bank: "question bank"
    }[materialType];

    await notifyStudentsForAcademicTarget({
      branchCodes,
      semester: subjectDetails?.semester,
      type: "material",
      title: "New study material available",
      message: `New ${materialLabel} uploaded for ${subjectDetails?.title || subjectId}, Module ${moduleNumber}.`,
      link: "/notes"
    });
  } catch (notificationError) {
    console.warn("[NOTIFICATIONS] Could not notify students:", notificationError.message);
  }

  const message = aiQueued > 0
    ? `Files uploaded successfully. AI indexing queued for ${aiQueued} PDF(s).`
    : "Files uploaded successfully.";

  logUpload("UPLOAD COMPLETED SUCCESSFULLY", {
    uploadedCount: savedNotes.length,
    aiQueued
  });

  res.status(201).json(
    new ApiResponse(201, null, message)
  );
});

const listNotes = asyncHandler(async (req, res) => {
  const subjectId = req.query.subject;

  if (!subjectId) return res.json([]);

  await resolveSubject(subjectId);

  const notes = await Note.find({
    subject: subjectId,
    url: { $exists: true, $ne: "" }
  })
    .sort({ uploadDate: -1 })
    .select(
      "displayTitle url publicId resourceType uploadedBy uploadedByName uploadedByRole uploadDate materialType moduleNumber"
    )
    .lean();

  const uploaderIds = [
    ...new Set(
      notes
        .map((note) => String(note.uploadedBy || ""))
        .filter((id) => /^[a-fA-F0-9]{24}$/.test(id))
    )
  ];

  const users = uploaderIds.length
    ? await User.find({
        _id: { $in: uploaderIds }
      })
        .select("name username role")
        .lean()
    : [];

  const userMap = new Map(
    users.map((user) => [
      String(user._id),
      user
    ])
  );

  res.json(
    notes.map((note) => {
      const uploader = userMap.get(
        String(note.uploadedBy)
      );

      return {
        id: note.publicId,
        displayTitle: note.displayTitle || "",
        url: note.url,
        resourceType: note.resourceType,
        materialType: note.materialType || "note",
        moduleNumber: note.moduleNumber || null,
        uploadedBy: note.uploadedBy,
        uploadedByName:
          note.uploadedByName ||
          uploader?.name ||
          uploader?.username ||
          "",
        uploadedByRole:
          note.uploadedByRole ||
          uploader?.role ||
          "",
        uploadDate: note.uploadDate,
        isOwner:
          req.auth?.role === "teacher" &&
          String(note.uploadedBy) === String(req.auth.sub)
      };
    })
  );
});

const deleteNote = asyncHandler(async (req, res) => {
  const fileId = req.query.filename;
  const subjectId = req.query.subject;

  if (!fileId || !subjectId) {
    throw new ApiError(400, "Missing data");
  }

  await resolveSubject(subjectId);

  const note = await Note.findOne({
    publicId: fileId,
    subject: subjectId
  });

  if (!note) {
    throw new ApiError(404, "File not found");
  }

  const isAdmin = [
    "admin",
    "superadmin"
  ].includes(req.auth.role);

  const isOwner =
    req.auth.role === "teacher" &&
    String(note.uploadedBy) === String(req.auth.sub);

  if (!isAdmin && !isOwner) {
    throw new ApiError(
      403,
      "You can delete only notes uploaded by your own account"
    );
  }

  await deleteFromCloudinary(
    note.publicId,
    note.resourceType
  );

  await Note.deleteOne({
    _id: note._id
  });

  res.status(200).json(
    new ApiResponse(
      200,
      { deletedRecords: 1 },
      "File and note record deleted successfully"
    )
  );
});

export {
  uploadNotes,
  listNotes,
  deleteNote
};
