import "./config/loadEnvironment.js";
import academicRoutes from "./routes/academic.js";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";

import { connectDatabase, getDiagnosticState } from "./config/database.js";
import { validateAuthenticationConfig } from "./config/authentication.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/auth.js";
import contactRoutes from "./routes/contact.js";
import fileRoutes from "./routes/files.js";
import chatRoutes from "./routes/chat.js";
import studentRoutes from "./routes/students.js";
import assignmentRoutes from "./routes/assignments.js";
import branchRoutes from "./routes/branches.js";
import notificationRoutes from "./routes/notifications.js";

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const BACKEND_FOLDER = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST = path.join(BACKEND_FOLDER, "..", "frontend", "dist");

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(express.static(FRONTEND_DIST));

// API routes
// TEMPORARY: diagnostic endpoint, remove after Render TLS issue is resolved
app.get("/__diagnostic", (req, res) => res.json(getDiagnosticState()));

// API routes
app.use(authRoutes);
app.use(academicRoutes);
app.use("/branches", branchRoutes);
app.use(fileRoutes);
app.use(contactRoutes);
app.use(chatRoutes);
app.use(studentRoutes);
app.use(assignmentRoutes);
app.use("/notifications", notificationRoutes);

// React client-side routes
app.use((req, res, next) => {
  if (req.method === "GET" && req.accepts("html")) {
    return res.sendFile(path.join(FRONTEND_DIST, "index.html"));
  }

  next();
});

app.use(errorHandler);

// Application startup
const startServer = async () => {
  try {
    validateAuthenticationConfig();
    try {
      await connectDatabase();
    } catch (error) {
      console.warn("Database unavailable:", error.message);

      if (error.reason?.servers) {
        for (const [address, server] of error.reason.servers) {
          console.warn(
            "MongoDB server detail:",
            address,
            server.error?.message || server.type
          );
        }
      }
    }
    app.listen(PORT, () => {
      console.log(`Example app listening at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exitCode = 1;
  }
};

const currentFilePath = fileURLToPath(import.meta.url);
const startedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (startedFilePath === currentFilePath) {
  startServer();
}

export { app, startServer };
