import multer from "multer";
import { ApiError } from "../utils/apiError.js";

const MAX_FILE_SIZE_BYTES = Number(process.env.MAX_FILE_SIZE_BYTES);

const validateSubject = (subject) => {
  if (
    typeof subject !== "string" ||
    !/^[a-zA-Z0-9_-]{1,64}$/.test(subject)
  ) {
    throw new ApiError(400, "Invalid subject");
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES }
});

export { MAX_FILE_SIZE_BYTES, upload, validateSubject };