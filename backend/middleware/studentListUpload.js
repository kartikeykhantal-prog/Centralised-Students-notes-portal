
import multer from "multer";
import { ApiError } from "../utils/apiError.js";

const MAX_STUDENT_LIST_SIZE = 2 * 1024 * 1024;

const studentListUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_STUDENT_LIST_SIZE,
    files: 1
  },
  fileFilter: (req, file, callback) => {
    const extension = file.originalname
      .split(".")
      .pop()
      .toLowerCase();

    if (!["csv", "xlsx"].includes(extension)) {
      return callback(
        new ApiError(400, "Only CSV and XLSX files are allowed")
      );
    }

    callback(null, true);
  }
});

export { studentListUpload, MAX_STUDENT_LIST_SIZE };
