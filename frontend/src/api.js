 
const API_BASE = "/api";

let accessToken = null;
let refreshPromise = null;

const setAccessToken = (token) => {
  accessToken = token;
};

const apiUrl = (url) => `${API_BASE}${url}`;

const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = fetch(apiUrl("/refresh"), {
      method: "POST",
      credentials: "include"
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload.message || "Session expired");
        }

        setAccessToken(payload.data.accessToken);
        return payload;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

const request = async (url, options = {}, canRefresh = true) => {
  const headers = new Headers(options.headers || {});

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(apiUrl(url), {
    credentials: "include",
    ...options,
    headers
  });

  if (
    response.status === 401 &&
    canRefresh &&
    !["/login", "/register", "/refresh"].includes(url)
  ) {
    try {
      await refreshAccessToken();
      return request(url, options, false);
    } catch (error) {
      accessToken = null;
      throw error;
    }
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || "Request failed");
  }

  return payload;
};

export const api = {
  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  login: (credentials) =>
    request("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials)
    }).then((response) => {
      setAccessToken(response.data.accessToken);
      return response;
    }),

  register: (credentials) =>
    request("/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials)
    }).then((response) => {
      setAccessToken(response.data.accessToken);
      return response;
    }),

  restoreSession: () => refreshAccessToken(),

  checkAdmin: () => request("/check-admin"),

  logout: () =>
    request("/logout", { method: "POST" }).finally(() => {
      accessToken = null;
    }),

  // --------------------------------------------------
  // CONTACT
  // --------------------------------------------------

  submitContact: (form) =>
    request("/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    }),

  // --------------------------------------------------
  // STUDY MATERIALS / NOTES
  // --------------------------------------------------

  listFiles: (subject) =>
    request(`/files?subject=${encodeURIComponent(subject)}`),

  uploadFiles: (subject, formData) =>
    request(`/upload?subject=${encodeURIComponent(subject)}`, {
      method: "POST",
      body: formData
    }),

  deleteFile: (subject, fileId) =>
    request(
      `/delete?subject=${encodeURIComponent(subject)}&filename=${encodeURIComponent(fileId)}`,
      { method: "DELETE" }
    ),

  // --------------------------------------------------
  // SUBJECT CHATBOT
  // --------------------------------------------------

  chat: (subject, messages, memorySummary = "") =>
    request("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject,
        messages,
        memorySummary
      })
    }),

  generateImage: (subject, prompt) =>
    request("/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, prompt })
    }),

  // --------------------------------------------------
  // GENERAL AI CHATBOT
  // --------------------------------------------------

  generalChat: (messages) =>
    request("/general-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages })
    }),

  // --------------------------------------------------
  // ACADEMIC MANAGEMENT
  // --------------------------------------------------

  getSemesters: (branchCode) =>
    request(
      branchCode
        ? `/semesters?branch=${encodeURIComponent(branchCode)}`
        : "/semesters"
    ),

  createSubject: (data) =>
    request("/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),

  updateSubject: (subjectId, data) =>
    request(`/subjects/${encodeURIComponent(subjectId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),

  // --------------------------------------------------
  // STUDENT MANAGEMENT
  // --------------------------------------------------

  getAuthorizedStudents: () =>
    request("/admin/students"),

  uploadAuthorizedStudents: (formData) =>
    request("/admin/students/upload", {
      method: "POST",
      body: formData
    }),

  // --------------------------------------------------
  // BRANCH MANAGEMENT
  // --------------------------------------------------

  getBranches: () => request("/branches"),

  createBranch: (data) =>
    request("/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),

  updateBranch: (branchId, data) =>
    request(`/branches/${encodeURIComponent(branchId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),

  // --------------------------------------------------
  // TEACHER MANAGEMENT
  // --------------------------------------------------

  getTeachers: () => request("/teachers"),

  createTeacher: (teacher) =>
    request("/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(teacher)
    }),

  updateTeacherAssignments: (teacherId, assignments) =>
    request(`/teachers/${encodeURIComponent(teacherId)}/assignments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(assignments)
    }),

  deleteTeacher: (teacherId) =>
    request(`/teachers/${encodeURIComponent(teacherId)}`, {
      method: "DELETE"
    }),

  getTeacherAssignments: () =>
    request("/teacher/assignments"),


  // --------------------------------------------------
  // NOTIFICATIONS
  // --------------------------------------------------

  getNotifications: () => request("/notifications"),

  markNotificationRead: (notificationId) =>
    request(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: "PATCH" }),

  markAllNotificationsRead: () =>
    request("/notifications/read-all", { method: "PATCH" }),

  clearAllNotifications: () =>
    request("/notifications/clear-all", { method: "DELETE" }),

  // --------------------------------------------------
  // SUBJECT ASSIGNMENTS
  // --------------------------------------------------

  getAssignments: (subjectId) =>
    request(`/assignments?subject=${encodeURIComponent(subjectId)}`),

  createAssignment: (subjectId, formData) =>
    request(`/assignments?subject=${encodeURIComponent(subjectId)}`, {
      method: "POST",
      body: formData
    }),

  updateAssignment: (subjectId, assignmentId, formData) =>
    request(
      `/assignments/${encodeURIComponent(assignmentId)}?subject=${encodeURIComponent(subjectId)}`,
      {
        method: "PATCH",
        body: formData
      }
    ),

  deleteAssignment: (subjectId, assignmentId) =>
    request(
      `/assignments/${encodeURIComponent(assignmentId)}?subject=${encodeURIComponent(subjectId)}`,
      { method: "DELETE" }
    ),

  // Student submission: backend resolves subject from assignment ID.
  submitAssignment: (assignmentId, formData) =>
    request(
      `/assignments/${encodeURIComponent(assignmentId)}/submissions`,
      {
        method: "POST",
        body: formData
      }
    ),

  // Teacher submission review.
  getAssignmentSubmissions: (subjectId, assignmentId) =>
    request(
      `/assignments/${encodeURIComponent(assignmentId)}/submissions?subject=${encodeURIComponent(subjectId)}`
    ),

  reviewAssignmentSubmission: (
    subjectId,
    assignmentId,
    submissionId,
    review
  ) =>
    request(
      `/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}?subject=${encodeURIComponent(subjectId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(review)
      }
    )
};
