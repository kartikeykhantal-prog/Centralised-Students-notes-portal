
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
  displayTitle: { type: String, trim: true, maxlength: 100, default: "" },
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
    enum: ["student", "teacher", "superadmin", "admin"],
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

// Assignments created by teachers for a particular subject.
const assignmentSchema = new mongoose.Schema({
  subjectId: {
    type: String,
    required: true,
    index: true
  },
  subjectCode: {
    type: String,
    required: true,
    uppercase: true,
    trim: true
  },
  subjectTitle: {
    type: String,
    required: true,
    trim: true
  },
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  branchCodes: [{
    type: String,
    uppercase: true,
    trim: true
  }],
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 10000
  },
  dueDate: {
    type: Date,
    required: true
  },
  attachment: {
    fileName: String,
    url: String,
    publicId: String,
    resourceType: String
  },
  createdBy: {
    type: String,
    required: true
  },
  createdByName: {
    type: String,
    trim: true
  },
  isPublished: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

assignmentSchema.index({ subjectId: 1, createdAt: -1 });

// One submission per student per assignment.
// Students can update their submission before or after the deadline.
const assignmentSubmissionSchema = new mongoose.Schema({
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Assignment",
    required: true
  },
  subjectId: {
    type: String,
    required: true,
    index: true
  },
  studentId: {
    type: String,
    required: true
  },
  studentName: {
    type: String,
    trim: true
  },
  studentUsername: {
    type: String,
    trim: true,
    lowercase: true
  },
  answerText: {
    type: String,
    trim: true,
    maxlength: 20000,
    default: ""
  },
  attachment: {
    fileName: String,
    url: String,
    publicId: String,
    resourceType: String
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ["submitted", "late", "reviewed"],
    default: "submitted"
  },
  feedback: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: ""
  },
  grade: {
    type: String,
    trim: true,
    maxlength: 50,
    default: ""
  },
  reviewedAt: Date,
  reviewedBy: String
}, { timestamps: true });

assignmentSubmissionSchema.index(
  { assignmentId: 1, studentId: 1 },
  { unique: true }
);

const refreshTokenSchema = new mongoose.Schema({
  tokenHash: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: String,
    required: true
  },
  username: {
    type: String,
    required: true
  },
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
  revokedAt: {
    type: Date,
    default: null
  }
});

const Contact = mongoose.model("Contact", contactSchema);
const Note = mongoose.model("Note", notesSchema);
const User = mongoose.model("User", userSchema);
const AuthorizedStudent = mongoose.model(
  "AuthorizedStudent",
  authorizedStudentSchema
);
const RefreshToken = mongoose.model("RefreshToken", refreshTokenSchema);
const Semester = mongoose.model("Semester", semesterSchema);
const Subject = mongoose.model("Subject", subjectSchema);
const Branch = mongoose.model("Branch", branchSchema);
const Assignment = mongoose.model("Assignment", assignmentSchema);
const AssignmentSubmission = mongoose.model(
  "AssignmentSubmission",
  assignmentSubmissionSchema
);

export {
  Contact,
  Note,
  RefreshToken,
  User,
  AuthorizedStudent,
  Semester,
  Subject,
  Branch,
  Assignment,
  AssignmentSubmission
};
