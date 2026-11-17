
import { useEffect, useState } from "react";
import { api } from "../api";
import {
  BookOpen,
  Plus,
  RefreshCw,
  Power,
  Save
} from "lucide-react";

const initialForm = {
  subjectId: "",
  subjectCode: "",
  title: "",
  semester: "2",
  branchCodes: []
};

export const SubjectManagementPage = () => {
  const [branches, setBranches] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [branchResponse, semesterResponse] = await Promise.all([
        api.getBranches(),
        api.getSemesters()
      ]);

      const activeBranches = (branchResponse.data || []).filter(
        (branch) => branch.isActive
      );

      const semesterData = semesterResponse.data || [];

      const allSubjects = semesterData.flatMap(
        (semester) => semester.subjects || []
      );

      setBranches(activeBranches);
      setSemesters(semesterData);
      setSubjects(allSubjects);
    } catch (err) {
      setError(err.message || "Unable to load academic data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({ ...initialForm });
    setError("");
    setSuccess("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleEdit = (subject) => {
    const existingCodes = subject.branchCodes || [];

    // Only automatically select an existing single-branch assignment.
    // Multiple or unassigned legacy subjects require an explicit choice.
    const selectedBranch =
      existingCodes.length === 1
        ? existingCodes[0]
        : existingCodes.length === 0 && subject.branch
          ? subject.branch
          : "";

    setEditingId(subject.subjectId);

    setForm({
      subjectId: subject.subjectId,
      subjectCode: subject.subjectCode || "",
      title: subject.title || "",
      semester: String(subject.semester),
      branchCodes: selectedBranch ? [selectedBranch] : []
    });

    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.subjectId.trim() ||
      !form.subjectCode.trim() ||
      !form.title.trim()
    ) {
      setError("Please fill in all subject details.");
      return;
    }

    if (form.branchCodes.length !== 1) {
      setError("Select exactly one branch for this subject.");
      return;
    }

    setSaving(true);

    try {
      const data = {
        subjectCode: form.subjectCode.trim().toUpperCase(),
        title: form.title.trim(),
        semester: Number(form.semester),
        branchCodes: [form.branchCodes[0]]
      };

      if (editingId) {
        await api.updateSubject(editingId, data);
        setSuccess("Subject updated successfully.");
      } else {
        await api.createSubject({
          ...data,
          subjectId: form.subjectId.trim()
        });

        setSuccess("Subject created successfully.");
      }

      setEditingId(null);
      setForm({ ...initialForm });

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to save subject.");
    } finally {
      setSaving(false);
    }
  };

  const toggleSubject = async (subject) => {
    setError("");
    setSuccess("");

    try {
      await api.updateSubject(subject.subjectId, {
        isActive: !subject.isActive
      });

      setSuccess("Subject status updated.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to update subject.");
    }
  };

  const getBranchNames = (codes) => {
    return (codes || [])
      .map(
        (code) =>
          branches.find((branch) => branch.code === code)?.name || code
      )
      .join(", ");
  };

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            ACADEMIC STRUCTURE
          </span>

          <h1>Subject Management</h1>

          <p>
            Create subjects and assign each subject to exactly one branch.
          </p>
        </div>

        <div className="welcome-icon">
          <BookOpen size={42} />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="branch-form">
        <div className="dashboard-section-heading">
          <div>
            <h2>{editingId ? "Edit Subject" : "Add New Subject"}</h2>
            <p>Each subject belongs to one branch only.</p>
          </div>
        </div>

        <div className="branch-form-grid">
          <label>
            Subject ID
            <input
              name="subjectId"
              value={form.subjectId}
              onChange={handleChange}
              placeholder="e.g. cse_python"
              disabled={Boolean(editingId)}
              required
            />
          </label>

          <label>
            Subject Code
            <input
              name="subjectCode"
              value={form.subjectCode}
              onChange={handleChange}
              placeholder="e.g. BCS201"
              required
            />
          </label>

          <label>
            Subject Name
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Python Programming"
              required
            />
          </label>

          <label>
            Semester
            <select
              name="semester"
              value={form.semester}
              onChange={handleChange}
              required
            >
              {semesters.map((semester) => (
                <option
                  key={semester.number}
                  value={semester.number}
                >
                  {semester.title}
                </option>
              ))}
            </select>
          </label>

          <label>
            Assign Branch
            <select
              value={form.branchCodes[0] || ""}
              onChange={(e) =>
                setForm((previous) => ({
                  ...previous,
                  branchCodes: e.target.value
                    ? [e.target.value]
                    : []
                }))
              }
              required
            >
              <option value="">Choose a branch</option>

              {branches.map((branch) => (
                <option key={branch.code} value={branch.code}>
                  {branch.name} ({branch.code})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="branch-actions">
          <button
            type="submit"
            disabled={saving || branches.length === 0}
          >
            {editingId ? <Save size={17} /> : <Plus size={17} />}

            {saving
              ? "Saving..."
              : editingId
                ? "Update Subject"
                : "Add Subject"}
          </button>

          {editingId && (
            <button
              type="button"
              className="view-all-link"
              onClick={resetForm}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="dashboard-tip">{error}</div>
      )}

      {success && (
        <div className="dashboard-tip">{success}</div>
      )}

      <div className="dashboard-section-heading semester-section-heading">
        <div>
          <h2>Existing Subjects</h2>
          <p>Manage subject details and branch assignments.</p>
        </div>

        <button
          type="button"
          className="view-all-link"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="branch-list">
        {loading ? (
          <p>Loading subjects...</p>
        ) : subjects.length === 0 ? (
          <div className="dashboard-tip">
            No subjects found.
          </div>
        ) : (
          subjects.map((subject) => {
            const codes = subject.branchCodes?.length
              ? subject.branchCodes
              : subject.branch
                ? [subject.branch]
                : [];

            return (
              <div
                className="branch-row"
                key={subject.subjectId}
              >
                <div className="branch-info">
                  <div className="branch-icon">
                    <BookOpen size={21} />
                  </div>

                  <div>
                    <strong>{subject.title}</strong>

                    <span>
                      {subject.subjectCode} · Semester {subject.semester}
                    </span>

                    <span>
                      Branch: {getBranchNames(codes) || "Not assigned"}
                    </span>
                  </div>
                </div>

                <div className="branch-actions">
                  <span
                    className={
                      subject.isActive
                        ? "branch-active"
                        : "branch-inactive"
                    }
                  >
                    {subject.isActive ? "Active" : "Inactive"}
                  </span>

                  <button
                    type="button"
                    className="branch-toggle"
                    onClick={() => handleEdit(subject)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="branch-toggle"
                    onClick={() => toggleSubject(subject)}
                  >
                    <Power size={15} />
                    {subject.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
