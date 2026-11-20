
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
      const parser = new PDFParse({ data: fileContents });
      try {
        const result = await parser.getText();
        text = result.text || "";
      } finally {
        await parser.destroy();
      }
    } else if (fileName.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer: fileContents });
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
      "Note text extraction failed for",
      file.originalname,
      error.message
    );
  }

  return text.replace(/\s+/g, " ").trim();
};

const uploadNotes = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    throw new ApiError(400, "No file selected");
  }

  const subjectId = req.query.subject;
  const subjectDetails = req.subject || await resolveSubject(subjectId);

  const moduleNumber = Number(req.body?.moduleNumber ?? 1);
  const materialType = req.body?.materialType ?? "note";

  if (
    !Number.isInteger(moduleNumber) ||
    moduleNumber < 1 ||
    moduleNumber > 5
  ) {
    throw new ApiError(400, "Module number must be between 1 and 5");
  }

  if (!["note", "question_bank", "pyq"].includes(materialType)) {
    throw new ApiError(400, "Invalid material type");
  }

  const uploader = await User.findById(req.auth.sub)
    .select("name username role")
    .lean();

  if (!uploader) {
    throw new ApiError(403, "Uploader account could not be verified");
  }

  const branchCode =
    subjectDetails?.branchCodes?.[0] ||
    subjectDetails?.branch ||
    "";

  const uploadedFiles = [];
  const savedFileIds = [];
  const savedNotes = [];

  try {
    for (const file of req.files) {
      const cloudFile = await uploadToCloudinary(file, subjectId);
      uploadedFiles.push(cloudFile);

      const noteText = await extractNoteText(file);

      const savedNote = await Note.create({
        fileName: cloudFile.public_id,
        originalName: file.originalname,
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
        uploadedByName: uploader.name || uploader.username,
        uploadedByRole: uploader.role
      });

      savedNotes.push(savedNote);
      savedFileIds.push(cloudFile.public_id);
    }
  } catch (error) {
    await Note.deleteMany({ publicId: { $in: savedFileIds } });

    for (const cloudFile of uploadedFiles) {
      try {
        await deleteFromCloudinary(
          cloudFile.public_id,
          cloudFile.resource_type
        );
      } catch (cleanupError) {
        console.warn(
          "Could not remove uploaded file during rollback:",
          cleanupError.message
        );
      }
    }

    throw error;
  }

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
      await queueMaterialForAI({
        materialId: note._id.toString(),
        cloudinaryUrl: note.url,
        semester: note.semester,
        subjectCode: note.subjectCode,
        moduleNumber: note.moduleNumber,
        type: note.materialType
      });
      aiQueued += 1;
    } catch (error) {
      console.warn(
        "AI indexing could not be queued for",
        note.originalName,
        error.message
      );
    }
  }

  const message = aiQueued > 0
    ? `Files uploaded successfully. AI indexing queued for ${aiQueued} PDF(s).`
    : "Files uploaded successfully.";

  res.status(201).json(new ApiResponse(201, null, message));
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
      "originalName url publicId resourceType uploadedBy uploadedByName uploadedByRole uploadDate"
    )
    .lean();

  const uploaderIds = [...new Set(
    notes
        .map((note) => String(note.uploadedBy || ""))
        .filter((id) => /^[a-fA-F0-9]{24}$/.test(id))
    )];

    const users = uploaderIds.length
      ? await User.find({ _id: { $in: uploaderIds } })
          .select("name username role")
          .lean()
      : [];

  const userMap = new Map(
    users.map((user) => [String(user._id), user])
  );

  res.json(notes.map((note) => {
    const uploader = userMap.get(String(note.uploadedBy));

    return {
      id: note.publicId,
      fileName: note.originalName,
      url: note.url,
      resourceType: note.resourceType,
      uploadedBy: note.uploadedBy,
      uploadedByName:
        note.uploadedByName ||
        uploader?.name ||
        uploader?.username ||
        "",
      uploadedByRole: note.uploadedByRole || uploader?.role || "",
      uploadDate: note.uploadDate,
      isOwner:
        req.auth?.role === "teacher" &&
        String(note.uploadedBy) === String(req.auth.sub)
    };
  }));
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

  if (!note) throw new ApiError(404, "File not found");

  const isAdmin = ["admin", "superadmin"].includes(req.auth.role);
  const isOwner =
    req.auth.role === "teacher" &&
    String(note.uploadedBy) === String(req.auth.sub);

  if (!isAdmin && !isOwner) {
    throw new ApiError(
      403,
      "You can delete only notes uploaded by your own account"
    );
  }

  await deleteFromCloudinary(note.publicId, note.resourceType);
  await Note.deleteOne({ _id: note._id });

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
