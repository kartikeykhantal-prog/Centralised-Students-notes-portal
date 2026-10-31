import { useEffect, useState } from "react";
import {
  UserPlus,
  Users,
  GraduationCap,
  BookOpen,
  RefreshCw,
  Save,
  X
} from "lucide-react";
import { api } from "../api";

export const TeachersPage = () => {
  const [teachers, setTeachers] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    username: "",
    password: ""
  });

  const [creating, setCreating] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [selectedSemesters, setSelectedSemesters] = useState([]);
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [teacherResponse, semesterResponse] = await Promise.all([
        api.getTeachers(),
        api.getSemesters()
      ]);

      setTeachers(teacherResponse.data || []);
      setSemesters(semesterResponse.data || []);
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

  const createTeacher = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setCreating(true);

    try {
      await api.createTeacher(form);

      setForm({ username: "", password: "" });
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

    setSelectedSemesters(teacher.assignedSemesters || []);

    setSelectedSubjects(
      (teacher.assignedSubjects || []).map((subject) =>
        typeof subject === "object" ? subject.subjectId : subject
      )
    );

    setError("");
    setMessage("");
  };

  const toggleSemester = (number) => {
    setSelectedSemesters((current) =>
      current.includes(number)
        ? current.filter((item) => item !== number)
        : [...current, number]
    );
  };

  const toggleSubject = (subjectId) => {
    setSelectedSubjects((current) =>
      current.includes(subjectId)
        ? current.filter((item) => item !== subjectId)
        : [...current, subjectId]
    );
  };

  const saveAssignments = async () => {
    if (!selectedTeacher) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await api.updateTeacherAssignments(selectedTeacher.id, {
        assignedSemesters: selectedSemesters,
        assignedSubjects: selectedSubjects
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

  return (
    <section className="student-dashboard">

      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            SUPER ADMIN WORKSPACE
          </span>

          <h1>Teacher Management</h1>

          <p>
            Create teacher accounts and manage their academic assignments.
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
          <span className="dashboard-eyebrow">
            NEW ACCOUNT
          </span>

          <h2>Create teacher account</h2>

          <p>
            Set up login credentials for a new teacher.
          </p>
        </div>
      </div>

      <form className="teacher-form" onSubmit={createTeacher}>
        <div className="teacher-form-grid">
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
          <span className="dashboard-eyebrow">
            TEACHING FACULTY
          </span>

          <h2>Registered teachers</h2>

          <p>
            View teacher accounts and manage their assignments.
          </p>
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
          teachers.map((teacher) => (
            <div className="teacher-list-row" key={teacher.id}>
              <div className="teacher-avatar">
                {(teacher.username?.[0] || "T").toUpperCase()}
              </div>

              <div className="teacher-list-info">
                <strong>{teacher.username}</strong>

                <span>
                  {(teacher.assignedSemesters || []).length} semesters
                  {" · "}
                  {(teacher.assignedSubjects || []).length} subjects
                </span>
              </div>

              <button
                className="teacher-secondary-button"
                onClick={() => openAssignments(teacher)}
              >
                Manage assignments
              </button>
            </div>
          ))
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

                <h2>{selectedTeacher.username}</h2>

                <p>Select semesters and subjects for this teacher.</p>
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

            <h3>Assign semesters</h3>

            <div className="teacher-option-grid">
              {semesters.map((semester) => (
                <label key={semester.number} className="teacher-option">
                  <input
                    type="checkbox"
                    checked={selectedSemesters.includes(semester.number)}
                    onChange={() => toggleSemester(semester.number)}
                  />

                  <span>
                    Semester {semester.number}
                  </span>
                </label>
              ))}
            </div>

            <h3>Assign subjects</h3>

            <div className="teacher-subject-options">
              {semesters.map((semester) => (
                <div key={semester.number}>
                  <h4>Semester {semester.number}</h4>

                  {(semester.subjects || []).map((subject) => (
                    <label
                      key={subject.subjectId}
                      className="teacher-option"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSubjects.includes(subject.subjectId)}
                        onChange={() => toggleSubject(subject.subjectId)}
                      />

                      <span>
                        {subject.title} ({subject.subjectCode})
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>

            <div className="teacher-modal-actions">
              <button
                type="button"
                className="teacher-secondary-button"
                onClick={() => setSelectedTeacher(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="teacher-primary-button"
                onClick={saveAssignments}
                disabled={saving}
              >
                <Save size={17} />
                {saving ? "Saving..." : "Save assignments"}
              </button>
            </div>
          </div>
        </div>
      )}

    </section>
  );
};