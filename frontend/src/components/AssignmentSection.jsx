import { useCallback, useEffect, useState } from "react";
import { api } from "../api";

const emptyForm = {
  title: "",
  description: "",
  dueDate: ""
};

const localDateTime = (value) => {
  if (!value) return "";

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short"
      })
    : "No due date";

const AssignmentSection = ({ subjectId, user, isAdmin }) => {
  const canManage = isAdmin || ["admin", "superadmin", "teacher"].includes(user?.role);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [attachment, setAttachment] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submissionFiles, setSubmissionFiles] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [expandedSubmissions, setExpandedSubmissions] = useState({});
  const [submissions, setSubmissions] = useState({});
  const [loadingSubmissions, setLoadingSubmissions] = useState({});
  const [reviewForms, setReviewForms] = useState({});
  const [reviewingId, setReviewingId] = useState(null);

  const loadAssignments = useCallback(async () => {
    const response = await api.getAssignments(subjectId);
    setAssignments(response.data || []);
  }, [subjectId]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.getAssignments(subjectId);
        if (active) setAssignments(response.data || []);
      } catch (err) {
        if (active) setError(err.message || "Unable to load assignments.");
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [subjectId]);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setAttachment(null);
    setEditingId(null);
  };

  const saveAssignment = async (event) => {
    event.preventDefault();

    if (!form.title.trim() || !form.description.trim() || !form.dueDate) {
      setError("Enter the title, instructions and due date.");
      return;
    }

    const formData = new FormData();
    formData.append("title", form.title.trim());
    formData.append("description", form.description.trim());
    formData.append("dueDate", new Date(form.dueDate).toISOString());

    if (attachment) formData.append("file", attachment);

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = editingId
        ? await api.updateAssignment(subjectId, editingId, formData)
        : await api.createAssignment(subjectId, formData);

      setMessage(response.message || "Assignment saved.");
      resetForm();
      await loadAssignments();
    } catch (err) {
      setError(err.message || "Unable to save assignment.");
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (assignment) => {
    setEditingId(assignment.id);
    setForm({
      title: assignment.title,
      description: assignment.description,
      dueDate: localDateTime(assignment.dueDate)
    });
    setAttachment(null);
    setError("");
    setMessage("");
    document.getElementById("assignment-create-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const removeAssignment = async (assignment) => {
    if (!window.confirm(`Delete "${assignment.title}" and all its submissions?`)) {
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await api.deleteAssignment(subjectId, assignment.id);
      setMessage(response.message || "Assignment deleted.");
      await loadAssignments();
    } catch (err) {
      setError(err.message || "Unable to delete assignment.");
    }
  };

  const submitWork = async (event, assignment) => {
    event.preventDefault();

    const answerText = answers[assignment.id] || "";
    const file = submissionFiles[assignment.id];

    if (!answerText.trim() && !file) {
      setError("Write an answer or select a file before submitting.");
      return;
    }

    const formData = new FormData();
    formData.append("answerText", answerText);

    if (file) formData.append("file", file);

    setSubmittingId(assignment.id);
    setError("");
    setMessage("");

    try {
      const response = await api.submitAssignment(assignment.id, formData);
      setMessage(response.message || "Assignment submitted.");
      setSubmissionFiles((current) => ({ ...current, [assignment.id]: null }));
      await loadAssignments();
    } catch (err) {
      setError(err.message || "Unable to submit assignment.");
    } finally {
      setSubmittingId(null);
    }
  };

  const toggleSubmissions = async (assignment) => {
    const currentlyOpen = Boolean(expandedSubmissions[assignment.id]);

    if (currentlyOpen) {
      setExpandedSubmissions((current) => ({
        ...current,
        [assignment.id]: false
      }));
      return;
    }

    // Always refresh when the panel is opened. An earlier empty result must
    // not stay cached after a student submits the assignment.
    setExpandedSubmissions((current) => ({
      ...current,
      [assignment.id]: true
    }));
    setLoadingSubmissions((current) => ({
      ...current,
      [assignment.id]: true
    }));
    setError("");

    try {
      const response = await api.getAssignmentSubmissions(
        subjectId,
        assignment.id
      );

      setSubmissions((current) => ({
        ...current,
        [assignment.id]: Array.isArray(response.data) ? response.data : []
      }));
    } catch (err) {
      setError(err.message || "Unable to load student submissions.");
      setExpandedSubmissions((current) => ({
        ...current,
        [assignment.id]: false
      }));
    } finally {
      setLoadingSubmissions((current) => ({
        ...current,
        [assignment.id]: false
      }));
    }
  };

  const reviewSubmission = async (event, assignment, submission) => {
    event.preventDefault();

    const review = reviewForms[submission.id] || {
      grade: submission.grade || "",
      feedback: submission.feedback || ""
    };

    setReviewingId(submission.id);
    setError("");
    setMessage("");

    try {
      const response = await api.reviewAssignmentSubmission(
        subjectId,
        assignment.id,
        submission.id,
        review
      );

      setMessage(response.message || "Submission reviewed.");

      const refreshed = await api.getAssignmentSubmissions(
        subjectId,
        assignment.id
      );

      setSubmissions((current) => ({
        ...current,
        [assignment.id]: refreshed.data || []
      }));
    } catch (err) {
      setError(err.message || "Unable to save review.");
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <section className="assignment-section">
      <div className="assignment-section-heading">
        <div>
          <p className="eyebrow">SUBJECT WORKSPACE</p>
          <h2>Assignments</h2>
          <p className="assignment-subtitle">
            {canManage
              ? "Create assignments and review student submissions."
              : "View your subject tasks, submit your work and track feedback."}
          </p>
        </div>

        <span className="assignment-count">
          {assignments.length} {assignments.length === 1 ? "assignment" : "assignments"}
        </span>
      </div>

      {canManage && (
        <form
          id="assignment-create-form"
          className="assignment-create-card"
          onSubmit={saveAssignment}
        >
          <div className="assignment-card-heading">
            <div>
              <span className="assignment-eyebrow">
                {editingId ? "EDIT ASSIGNMENT" : "TEACHER WORKSPACE"}
              </span>
              <h3>{editingId ? "Update assignment" : "Create a new assignment"}</h3>
            </div>
          </div>

          <label>
            Assignment title
            <input
              name="title"
              value={form.title}
              onChange={updateForm}
              maxLength={160}
              placeholder="Example: Module 2 - Programming exercises"
              required
            />
          </label>

          <label>
            Instructions
            <textarea
              name="description"
              value={form.description}
              onChange={updateForm}
              rows={5}
              maxLength={10000}
              placeholder="Explain the task, requirements and submission guidelines..."
              required
            />
          </label>

          <div className="assignment-form-row">
            <label>
              Due date and time
              <input
                type="datetime-local"
                name="dueDate"
                value={form.dueDate}
                onChange={updateForm}
                required
              />
            </label>

            <label>
              Attachment (optional)
              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
                onChange={(event) => setAttachment(event.target.files?.[0] || null)}
              />
            </label>
          </div>

          {attachment && (
            <p className="assignment-file-selected">
              Selected: {attachment.name}
            </p>
          )}

          <div className="assignment-form-actions">
            <button className="primary-button" type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editingId
                  ? "Save changes"
                  : "Publish assignment"}
            </button>

            {editingId && (
              <button
                className="assignment-secondary-button"
                type="button"
                onClick={resetForm}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      )}

      {(error || message) && (
        <div
          className={`assignment-alert ${error ? "is-error" : "is-success"}`}
          role="status"
        >
          {error || message}
        </div>
      )}

      {loading ? (
        <div className="assignment-empty">Loading assignments...</div>
      ) : assignments.length === 0 ? (
        <div className="assignment-empty">
          <span className="assignment-empty-icon">📝</span>
          <strong>No assignments yet</strong>
          <p>
            {canManage
              ? "Create the first assignment for this subject."
              : "Your teacher has not published an assignment for this subject yet."}
          </p>
        </div>
      ) : (
        <div className="assignment-list">
          {assignments.map((assignment) => {
            const submission = assignment.submission;
            const isReviewed = submission?.status === "reviewed";
            const isLate = submission?.status === "late";
            const isPastDue = new Date(assignment.dueDate) < new Date();

            return (
              <article className="assignment-card" key={assignment.id}>
                <div className="assignment-card-top">
                  <div>
                    <span className="assignment-eyebrow">
                      {assignment.subjectCode} · Semester {assignment.semester}
                    </span>
                    <h3>{assignment.title}</h3>
                  </div>

                  {!canManage && (
                    <span className={`assignment-status ${
                      isReviewed ? "reviewed" :
                      isLate ? "late" :
                      submission ? "submitted" :
                      isPastDue ? "overdue" : "pending"
                    }`}>
                      {isReviewed ? "Reviewed" :
                       isLate ? "Submitted late" :
                       submission ? "Submitted" :
                       isPastDue ? "Overdue" : "Pending"}
                    </span>
                  )}
                </div>

                <p className="assignment-description">
                  {assignment.description}
                </p>

                <div className="assignment-meta">
                  <span>
                    <strong>Due:</strong> {formatDate(assignment.dueDate)}
                  </span>
                  <span>
                    <strong>By:</strong> {assignment.createdByName || "Teacher"}
                  </span>
                </div>

                {assignment.attachment?.url && (
                  <a
                    className="assignment-attachment-link"
                    href={assignment.attachment.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    📎 Open assignment attachment: {assignment.attachment.fileName}
                  </a>
                )}

                {canManage ? (
                  <>
                    <div className="assignment-actions">
                      <button
                        type="button"
                        className="assignment-secondary-button"
                        onClick={() => toggleSubmissions(assignment)}
                      >
                        {expandedSubmissions[assignment.id]
                          ? "Hide submissions"
                          : "View submissions"}
                      </button>

                      <button
                        type="button"
                        className="assignment-secondary-button"
                        onClick={() => startEditing(assignment)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="assignment-danger-button"
                        onClick={() => removeAssignment(assignment)}
                      >
                        Delete
                      </button>
                    </div>

                    {expandedSubmissions[assignment.id] && (
                      <div className="assignment-submissions">
                        <h4>
                          Student submissions (
                          {(submissions[assignment.id] || []).length})
                        </h4>

                        {loadingSubmissions[assignment.id] ? (
                          <p className="assignment-empty-inline">
                            Refreshing student submissions...
                          </p>
                        ) : (submissions[assignment.id] || []).length === 0 ? (
                          <p className="assignment-empty-inline">
                            No students have submitted this assignment yet.
                          </p>
                        ) : (
                          (submissions[assignment.id] || []).map((item) => {
                            const review = reviewForms[item.id] || {
                              grade: item.grade || "",
                              feedback: item.feedback || ""
                            };

                            return (
                              <div className="assignment-submission-card" key={item.id}>
                                <div className="assignment-submission-heading">
                                  <strong>{item.studentName || item.studentUsername}</strong>
                                  <span className={`assignment-status ${
                                    item.status === "reviewed" ? "reviewed" :
                                    item.status === "late" ? "late" : "submitted"
                                  }`}>
                                    {item.status}
                                  </span>
                                </div>

                                <small>
                                  {item.studentUsername} · {formatDate(item.submittedAt)}
                                </small>

                                {item.answerText && (
                                  <div className="assignment-answer">
                                    <strong>Written answer</strong>
                                    <p>{item.answerText}</p>
                                  </div>
                                )}

                                {item.attachment?.url && (
                                  <a
                                    className="assignment-attachment-link"
                                    href={item.attachment.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    📎 {item.attachment.fileName}
                                  </a>
                                )}

                                <form
                                  className="assignment-review-form"
                                  onSubmit={(event) =>
                                    reviewSubmission(event, assignment, item)
                                  }
                                >
                                  <label>
                                    Grade
                                    <input
                                      value={review.grade}
                                      maxLength={50}
                                      placeholder="Example: 8/10 or A"
                                      onChange={(event) =>
                                        setReviewForms((current) => ({
                                          ...current,
                                          [item.id]: {
                                            ...review,
                                            grade: event.target.value
                                          }
                                        }))
                                      }
                                    />
                                  </label>

                                  <label>
                                    Feedback
                                    <textarea
                                      rows={2}
                                      maxLength={5000}
                                      value={review.feedback}
                                      placeholder="Feedback for the student..."
                                      onChange={(event) =>
                                        setReviewForms((current) => ({
                                          ...current,
                                          [item.id]: {
                                            ...review,
                                            feedback: event.target.value
                                          }
                                        }))
                                      }
                                    />
                                  </label>

                                  <button
                                    className="primary-button"
                                    type="submit"
                                    disabled={reviewingId === item.id}
                                  >
                                    {reviewingId === item.id
                                      ? "Saving..."
                                      : "Save review"}
                                  </button>
                                </form>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="assignment-student-work">
                    {submission && (
                      <div className="assignment-existing-submission">
                        <strong>Your submission</strong>
                        <span>Submitted: {formatDate(submission.submittedAt)}</span>

                        {submission.answerText && (
                          <p>{submission.answerText}</p>
                        )}

                        {submission.attachment?.url && (
                          <a
                            className="assignment-attachment-link"
                            href={submission.attachment.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            📎 {submission.attachment.fileName}
                          </a>
                        )}

                        {submission.grade && (
                          <p><strong>Grade:</strong> {submission.grade}</p>
                        )}

                        {submission.feedback && (
                          <p><strong>Teacher feedback:</strong> {submission.feedback}</p>
                        )}
                      </div>
                    )}

                    {!isReviewed && (
                      <form
                        className="assignment-submit-form"
                        onSubmit={(event) => submitWork(event, assignment)}
                      >
                        <label>
                          {submission ? "Update your written answer" : "Your written answer"}
                          <textarea
                            rows={4}
                            maxLength={20000}
                            value={answers[assignment.id] ?? submission?.answerText ?? ""}
                            onChange={(event) =>
                              setAnswers((current) => ({
                                ...current,
                                [assignment.id]: event.target.value
                              }))
                            }
                            placeholder="Write your answer here..."
                          />
                        </label>

                        <label>
                          Attach your work (optional)
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
                            onChange={(event) =>
                              setSubmissionFiles((current) => ({
                                ...current,
                                [assignment.id]: event.target.files?.[0] || null
                              }))
                            }
                          />
                        </label>

                        {submissionFiles[assignment.id] && (
                          <small>
                            Selected: {submissionFiles[assignment.id].name}
                          </small>
                        )}

                        <button
                          className="primary-button"
                          type="submit"
                          disabled={submittingId === assignment.id}
                        >
                          {submittingId === assignment.id
                            ? "Submitting..."
                            : submission
                              ? "Update submission"
                              : "Submit assignment"}
                        </button>
                      </form>
                    )}

                    {isReviewed && (
                      <p className="assignment-reviewed-note">
                        Your submission has been reviewed. It can no longer be changed.
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default AssignmentSection;
