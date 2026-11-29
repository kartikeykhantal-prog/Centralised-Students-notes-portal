import multer from "multer";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { MAX_FILE_SIZE_BYTES } from "./upload.js";
import { MAX_STUDENT_LIST_SIZE } from "./studentListUpload.js";

const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  // Temporary diagnostics for PDF/material uploads.
  if (req.originalUrl?.includes("/upload")) {
    console.error("[UPLOAD-DIAG] BACKEND ERROR", {
      method: req.method,
      url: req.originalUrl,
      userId: req.auth?.sub || "Not available",
      errorName: error?.name,
      errorMessage: error?.message,
      errorCode: error?.code,
      errorStack: error?.stack
    });
  }

  let apiError;

  if (error instanceof ApiError) {
    apiError = error;
  } else if (
    error instanceof multer.MulterError &&
    error.code === "LIMIT_FILE_SIZE"
  ) {
    const isStudentListUpload =
      req.path === "/admin/students/upload";

    const maxSize = isStudentListUpload
      ? MAX_STUDENT_LIST_SIZE
      : MAX_FILE_SIZE_BYTES;

    apiError = new ApiError(
      400,
      `File must be ${maxSize} bytes or smaller`
    );
  } else {
    console.error("[BACKEND-ERROR]", error);

    apiError = new ApiError(
      500,
      "Internal server error"
    );
  }

  const response = new ApiResponse(
    apiError.statusCode,
    null,
    apiError.message,
    false
  );

  if (apiError.errors.length > 0) {
    response.errors = apiError.errors;
  }

  res.status(apiError.statusCode).json(response);
};

export { errorHandler };