
import mongoose from "mongoose";

const contactSchema = new mongoose.Schema({
  name: String,
  email: String,
  subject: String,
  message: String
});

const notesSchema = new mongoose.Schema({
  fileName: { type: String, required: true },
  originalName: { type: String, required: true },
  noteText: { type: String, default: "" },
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  resourceType: { type: String, required: true },
  subject: { type: String, required: true },
  semester: Number,
  subjectCode: { type: String, uppercase: true, trim: true },
  branchCode: { type: String, uppercase: true, trim: true },
  moduleNumber: Number,
  materialType: {
    type: String,
    enum: ["note", "question_bank", "pyq"],
    default: "note"
  },
  uploadedBy: { type: String, required: true },
  uploadedByName: { type: String, trim: true },
  uploadedByRole: { type: String, trim: true },
  uploadDate: { type: Date, default: Date.now }
});

const teachingBranchSchema = new mongoose.Schema({
  branchCode: {
    type: String,
    required: true,
    uppercase: true,
    trim: true
  },
  subjects: [{ type: String, trim: true }]
}, { _id: false });

const teachingAssignmentSchema = new mongoose.Schema({
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  branches: [teachingBranchSchema]
}, { _id: false });

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  name: { type: String, trim: true },
  passwordHash: { type: String, required: true },
  role: {
    type: String,
    enum: ["student", "teacher", "superadmin"],
    default: "student"
  },
  branch: {
    type: String,
    uppercase: true,
    trim: true,
    required: function () {
      return this.role === "student";
    }
  },
  admissionYear: {
    type: Number,
    required: function () {
      return this.role === "student";
    }
  },
  currentSemester: {
    type: Number,
    min: 1,
    max: 8,
    required: function () {
      return this.role === "student";
    }
  },
  // Kept for compatibility with existing teacher records and frontend pages.
  assignedSemesters: [{ type: Number }],
  assignedSubjects: [{ type: String }],
  teachingAssignments: {
    type: [teachingAssignmentSchema],
    default: []
  },
  createdAt: { type: Date, default: Date.now }
});

const authorizedStudentSchema = new mongoose.Schema({
  usn: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true
  },
  name: { type: String, required: true, trim: true },
  branch: {
    type: String,
    required: true,
    uppercase: true,
    trim: true
  },
  admissionYear: { type: Number, required: true },
  currentSemester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  isAuthorized: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

const branchSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

const semesterSchema = new mongoose.Schema({
  number: {
    type: Number,
    required: true,
    unique: true,
    min: 1,
    max: 8
  },
  title: { type: String, required: true, trim: true },
  isActive: { type: Boolean, default: true }
});

const subjectSchema = new mongoose.Schema({
  subjectId: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  subjectCode: {
    type: String,
    required: true,
    uppercase: true,
    trim: true
  },
  title: { type: String, required: true, trim: true },
  branch: {
    type: String,
    uppercase: true,
    trim: true,
    required: false
  },
  branchCodes: {
    type: [String],
    default: []
  },
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  isActive: { type: Boolean, default: true }
});

const refreshTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  username: { type: String, required: true },
  role: {
    type: String,
    enum: ["student", "teacher", "superadmin", "admin"],
    required: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 }
  },
  revokedAt: { type: Date, default: null }
});

const Contact = mongoose.model("Contact", contactSchema);
const Note = mongoose.model("Note", notesSchema);
const User = mongoose.model("User", userSchema);
const AuthorizedStudent = mongoose.model("AuthorizedStudent", authorizedStudentSchema);
const RefreshToken = mongoose.model("RefreshToken", refreshTokenSchema);
const Semester = mongoose.model("Semester", semesterSchema);
const Subject = mongoose.model("Subject", subjectSchema);
const Branch = mongoose.model("Branch", branchSchema);

export {
  Contact,
  Note,
  RefreshToken,
  User,
  AuthorizedStudent,
  Semester,
  Subject,
  Branch
};
