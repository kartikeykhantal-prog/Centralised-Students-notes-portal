
import { useEffect, useState } from "react";
import {
  UserPlus,
  Users,
  GraduationCap,
  BookOpen,
  RefreshCw,
  Save,
  Trash2,
  X
} from "lucide-react";
import { api } from "../api";

const normalizeCode = (value) => String(value || "").trim().toUpperCase();

const getSubjectBranches = (subject) => {
  if (Array.isArray(subject.branchCodes) && subject.branchCodes.length) {
    return subject.branchCodes.map(normalizeCode);
  }

  return subject.branch ? [normalizeCode(subject.branch)] : [];
};

const updateNestedAssignment = (
  current,
  semesterNumber,
  branchCode,
  subjectId,
  shouldAdd
) => {
  const next = structuredClone(current);

  let semester = next.find(
    (item) => Number(item.semester) === Number(semesterNumber)
  );

  if (!semester && shouldAdd) {
    semester = {
      semester: Number(semesterNumber),
      branches: []
    };
    next.push(semester);
  }

  if (!semester) return next;

  let branch = semester.branches.find(
    (item) => normalizeCode(item.branchCode) === normalizeCode(branchCode)
  );

  if (!branch && shouldAdd) {
    branch = {
      branchCode: normalizeCode(branchCode),
      subjects: []
    };
    semester.branches.push(branch);
  }

  if (branch) {
    if (shouldAdd) {
      if (!branch.subjects.includes(subjectId)) {
        branch.subjects.push(subjectId);
      }
    } else {
      branch.subjects = branch.subjects.filter(
        (id) => id !== subjectId
      );
    }
  }

  semester.branches = semester.branches.filter(
    (item) => item.subjects.length > 0
  );

  return next.filter((item) => item.branches.length > 0);
};

export const TeachersPage = () => {
  const [teachers, setTeachers] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [branches, setBranches] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    name: "",
    username: "",
    password: ""
  });

  const [creating, setCreating] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [selectedAssignments, setSelectedAssignments] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState(false);
  const [deletingTeacher, setDeletingTeacher] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [teacherResponse, semesterResponse, branchResponse] =
        await Promise.all([
          api.getTeachers(),
          api.getSemesters(),
          api.getBranches()
        ]);

      setTeachers(teacherResponse.data || []);
      setSemesters(semesterResponse.data || []);
      setBranches(
        (branchResponse.data || []).filter(
          (branch) => branch.isActive !== false
        )
      );
    } catch (err) {
      setError(err.message || "Unable to load teacher information.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const allSubjects = semesters.flatMap((semester) =>
    (semester.subjects || []).map((subject) => ({
      ...subject,
      semesterNumber: semester.number
    }))
  );

  const selectedSemesterData = semesters.find(
    (semester) => Number(semester.number) === Number(selectedSemester)
  );

  const subjectsForSelection = (selectedSemesterData?.subjects || []).filter(
    (subject) =>
      getSubjectBranches(subject).includes(normalizeCode(selectedBranch))
  );

  const createTeacher = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setCreating(true);

    try {
      await api.createTeacher({
        name: form.name,
        username: form.username,
        password: form.password,
        teachingAssignments: []
      });

      setForm({
        name: "",
        username: "",
        password: ""
      });

      setMessage("Teacher account created successfully.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to create teacher account.");
    } finally {
      setCreating(false);
    }
  };

  const openAssignments = (teacher) => {
    setSelectedTeacher(teacher);
    setDeleteConfirmation(false);
    setSelectedAssignments(
      structuredClone(teacher.teachingAssignments || [])
    );

    setSelectedSemester(
      semesters.length ? String(semesters[0].number) : ""
    );

    setSelectedBranch(
      branches.length ? normalizeCode(branches[0].code) : ""
    );

    setError("");
    setMessage("");
  };

  const toggleSubject = (subjectId) => {
    const semesterNumber = Number(selectedSemester);
    const branchCode = normalizeCode(selectedBranch);

    const exists = selectedAssignments.some(
      (item) =>
        Number(item.semester) === semesterNumber &&
        (item.branches || []).some(
          (branch) =>
            normalizeCode(branch.branchCode) === branchCode &&
            (branch.subjects || []).includes(subjectId)
        )
    );

    setSelectedAssignments((current) =>
      updateNestedAssignment(
        current,
        semesterNumber,
        branchCode,
        subjectId,
        !exists
      )
    );
  };

  const isSubjectSelected = (subjectId) =>
    selectedAssignments.some(
      (item) =>
        Number(item.semester) === Number(selectedSemester) &&
        (item.branches || []).some(
          (branch) =>
            normalizeCode(branch.branchCode) === normalizeCode(selectedBranch) &&
            (branch.subjects || []).includes(subjectId)
        )
    );

  const saveAssignments = async () => {
    if (!selectedTeacher) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await api.updateTeacherAssignments(selectedTeacher.id, {
        teachingAssignments: selectedAssignments
      });

      setMessage("Teacher assignments updated successfully.");
      setSelectedTeacher(null);
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to update assignments.");
    } finally {
      setSaving(false);
    }
  };

  const deleteSelectedTeacher = async () => {
    if (!selectedTeacher || deletingTeacher) return;

    setDeletingTeacher(true);
    setError("");
    setMessage("");

    try {
      await api.deleteTeacher(selectedTeacher.id);

      const deletedName =
        selectedTeacher.name || selectedTeacher.username;

      setTeachers((current) =>
        current.filter((teacher) => teacher.id !== selectedTeacher.id)
      );
      setSelectedTeacher(null);
      setDeleteConfirmation(false);
      setMessage(`Teacher account "${deletedName}" was deleted successfully. Existing notes and assignments have been preserved.`);
    } catch (err) {
      setError(err.message || "Unable to delete teacher account.");
    } finally {
      setDeletingTeacher(false);
    }
  };

  const assignmentCounts = (teacher) => {
    const assignments = teacher.teachingAssignments || [];

    const semestersCount = new Set(
      assignments.map((item) => Number(item.semester))
    ).size;

    const subjectsCount = assignments.reduce(
      (total, item) =>
        total +
        (item.branches || []).reduce(
          (branchTotal, branch) =>
            branchTotal + (branch.subjects || []).length,
          0
        ),
      0
    );

    return { semestersCount, subjectsCount };
  };

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            SUPER ADMIN WORKSPACE
          </span>
          <h1>Teacher Management</h1>
          <p>
            Create teacher accounts and manage semester, branch and subject
            assignments.
          </p>
        </div>

        <div className="welcome-icon">
          <Users size={42} />
        </div>
      </div>

      <div className="student-stats">
        <div className="stat-card">
          <div className="stat-icon blue">
            <Users size={22} />
          </div>
          <div>
            <strong>{loading ? "—" : teachers.length}</strong>
            <span>Registered teachers</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <GraduationCap size={22} />
          </div>
          <div>
            <strong>{loading ? "—" : semesters.length}</strong>
            <span>Active semesters</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <BookOpen size={22} />
          </div>
          <div>
            <strong>{loading ? "—" : allSubjects.length}</strong>
            <span>Available subjects</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="dashboard-tip">
          <p>{error}</p>
        </div>
      )}

      {message && (
        <div className="dashboard-tip">
          <p>{message}</p>
        </div>
      )}

      <div className="dashboard-section-heading">
        <div>
          <span className="dashboard-eyebrow">NEW ACCOUNT</span>
          <h2>Create teacher account</h2>
          <p>Set up login credentials for a new teacher.</p>
        </div>
      </div>

      <form className="teacher-form" onSubmit={createTeacher}>
        <div className="teacher-form-grid">
          <label>
            Teacher name
            <input
              type="text"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="Enter teacher's full name"
              required
            />
          </label>

          <label>
            Username
            <input
              type="text"
              value={form.username}
              onChange={(event) =>
                setForm({ ...form, username: event.target.value })
              }
              placeholder="Enter teacher username"
              minLength={3}
              maxLength={30}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
              placeholder="Create a password"
              minLength={8}
              required
            />
          </label>
        </div>

        <button
          type="submit"
          className="teacher-primary-button"
          disabled={creating}
        >
          <UserPlus size={17} />
          {creating ? "Creating..." : "Create teacher"}
        </button>
      </form>

      <div className="dashboard-section-heading semester-section-heading">
        <div>
          <span className="dashboard-eyebrow">TEACHING FACULTY</span>
          <h2>Registered teachers</h2>
          <p>View teacher accounts and manage their assignments.</p>
        </div>

        <button
          className="view-all-link"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="teacher-list">
        {loading ? (
          <p>Loading teachers...</p>
        ) : teachers.length === 0 ? (
          <div className="dashboard-tip">
            <Users size={22} />
            <p>No teachers registered yet.</p>
          </div>
        ) : (
          teachers.map((teacher) => {
            const counts = assignmentCounts(teacher);

            return (
              <div className="teacher-list-row" key={teacher.id}>
                <div className="teacher-avatar">
                  {(
                    teacher.name?.[0] ||
                    teacher.username?.[0] ||
                    "T"
                  ).toUpperCase()}
                </div>

                <div className="teacher-list-info">
                  <strong>{teacher.name || teacher.username}</strong>
                  <span>
                    @{teacher.username}
                    {" · "}
                    {counts.semestersCount} semesters
                    {" · "}
                    {counts.subjectsCount} subjects
                  </span>
                </div>

                <button
                  className="teacher-secondary-button"
                  onClick={() => openAssignments(teacher)}
                >
                  Manage assignments
                </button>
              </div>
            );
          })
        )}
      </div>

      {selectedTeacher && (
        <div className="teacher-modal-backdrop">
          <div className="teacher-modal">
            <div className="teacher-modal-heading">
              <div>
                <span className="dashboard-eyebrow">
                  TEACHER ASSIGNMENTS
                </span>
                <h2>
                  {selectedTeacher.name || selectedTeacher.username}
                </h2>
                <p>
                  Select a semester, choose a branch, and assign subjects.
                </p>
              </div>

              <button
                type="button"
                className="teacher-close-button"
                onClick={() => setSelectedTeacher(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="teacher-form-grid">
              <label>
                Select semester
                <select
                  value={selectedSemester}
                  onChange={(event) =>
                    setSelectedSemester(event.target.value)
                  }
                >
                  {semesters.map((semester) => (
                    <option
                      key={semester.number}
                      value={semester.number}
                    >
                      Semester {semester.number}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Select branch
                <select
                  value={selectedBranch}
                  onChange={(event) =>
                    setSelectedBranch(event.target.value)
                  }
                >
                  {branches.map((branch) => (
                    <option key={branch.code} value={branch.code}>
                      {branch.name || branch.code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="teacher-subject-options">
              <h3>
                Semester {selectedSemester || "—"} ·{" "}
                {selectedBranch || "Select branch"}
              </h3>

              {semesters.length === 0 ? (
                <p>No active semesters available.</p>
              ) : branches.length === 0 ? (
                <p>No active branches available. Add a branch first.</p>
              ) : subjectsForSelection.length === 0 ? (
                <p>
                  No active subjects are assigned to this branch in this
                  semester. Add or activate subjects in Subject Management.
                </p>
              ) : (
                subjectsForSelection.map((subject) => (
                  <label
                    key={subject.subjectId}
                    className="teacher-option"
                  >
                    <input
                      type="checkbox"
                      checked={isSubjectSelected(subject.subjectId)}
                      onChange={() => toggleSubject(subject.subjectId)}
                    />
                    <span>
                      {subject.title} ({subject.subjectCode})
                    </span>
                  </label>
                ))
              )}
            </div>

            {deleteConfirmation ? (
              <div className="teacher-delete-confirmation">
                <strong>Delete this teacher account?</strong>
                <p>
                  {selectedTeacher.name || selectedTeacher.username} will no
                  longer be able to sign in. Existing notes, assignments and
                  student submissions will remain available.
                </p>
                <div className="teacher-modal-actions">
                  <button
                    type="button"
                    className="teacher-secondary-button"
                    onClick={() => setDeleteConfirmation(false)}
                    disabled={deletingTeacher}
                  >
                    Keep teacher
                  </button>
                  <button
                    type="button"
                    className="teacher-danger-button"
                    onClick={deleteSelectedTeacher}
                    disabled={deletingTeacher}
                  >
                    <Trash2 size={16} />
                    {deletingTeacher ? "Deleting..." : "Confirm delete"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="teacher-modal-actions">
                <button
                  type="button"
                  className="teacher-danger-button teacher-delete-trigger"
                  onClick={() => setDeleteConfirmation(true)}
                  disabled={saving}
                >
                  <Trash2 size={16} />
                  Delete teacher
                </button>

                <button
                  type="button"
                  className="teacher-secondary-button"
                  onClick={() => setSelectedTeacher(null)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="teacher-primary-button"
                  onClick={saveAssignments}
                  disabled={saving || deletingTeacher}
                >
                  <Save size={17} />
                  {saving ? "Saving..." : "Save assignments"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
