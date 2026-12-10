
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  Layers,
  ArrowRight,
  RefreshCw,
  ClipboardList
} from "lucide-react";
import { api } from "../api";

export const TeacherDashboard = ({ user }) => {
  const [assignments, setAssignments] = useState({
    assignedSemesters: [],
    subjects: []
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.getTeacherAssignments();

      // Backend returns assignedSubjects, not subjects.
      setAssignments({
        assignedSemesters: response.data?.assignedSemesters || [],
        subjects: response.data?.assignedSubjects || []
      });
    } catch (err) {
      setError(
        err.message || "Unable to load teacher information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const semesters = assignments.assignedSemesters;
  const subjects = assignments.subjects;

  return (
    <section className="student-dashboard">

      {/* Welcome Section */}
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            TEACHER WORKSPACE
          </span>

          <h1>
            Welcome back, {user?.name || user?.username || "Teacher"}! 👋
          </h1>

          <p>
            Manage your assigned subjects and learning resources.
          </p>
        </div>

        <div className="welcome-icon">
          <GraduationCap size={42} />
        </div>
      </div>

      {/* Statistics */}
      <div className="student-stats">

        <div className="stat-card">
          <div className="stat-icon blue">
            <Layers size={22} />
          </div>

          <div>
            <strong>
              {loading ? "—" : semesters.length}
            </strong>
            <span>Assigned semesters</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <BookOpen size={22} />
          </div>

          <div>
            <strong>
              {loading ? "—" : subjects.length}
            </strong>
            <span>Assigned subjects</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <ClipboardList size={22} />
          </div>

          <div>
            <strong>
              {loading ? "—" : "Active"}
            </strong>
            <span>Account status</span>
          </div>
        </div>

      </div>

      {/* Error Message */}
      {error && (
        <div className="dashboard-tip">
          <p>{error}</p>

          <button
            onClick={loadDashboard}
            className="view-all-link"
          >
            Try again <RefreshCw size={15} />
          </button>
        </div>
      )}

      {/* Assigned Subjects */}
      <div className="dashboard-section-heading">
        <div>
          <span className="dashboard-eyebrow">
            YOUR ACADEMIC WORK
          </span>

          <h2>Assigned subjects</h2>

          <p>
            Access the subjects assigned to you by the administrator.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="dashboard-tip">
          Loading your assignments...
        </div>
      ) : subjects.length === 0 ? (
        <div className="dashboard-tip">
          <BookOpen size={22} />

          <p>
            No subjects have been assigned to you yet.
            Please contact the administrator.
          </p>
        </div>
      ) : (
        <div className="dashboard-semester-grid">
          {subjects.map((subject) => (
            <Link
              to={`/subjects/${subject.subjectId}`}
              className="dashboard-semester-card"
              key={subject.subjectId}
            >
              <div className="quick-card-icon blue">
                <BookOpen size={24} />
              </div>

              <h3>{subject.title}</h3>

              <p>{subject.subjectCode}</p>

              <span className="quick-card-link">
                Open subject <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Assigned Semesters */}
      <div className="dashboard-section-heading semester-section-heading">
        <div>
          <span className="dashboard-eyebrow">
            ACADEMIC RESPONSIBILITIES
          </span>

          <h2>Your semesters</h2>

          <p>
            Semesters assigned to your teaching account.
          </p>
        </div>
      </div>

      <div className="quick-access-grid">
        {loading ? (
          <div className="dashboard-tip">
            Loading semesters...
          </div>
        ) : semesters.length === 0 ? (
          <div className="dashboard-tip">
            No semesters assigned yet.
          </div>
        ) : (
          semesters.map((semester) => (
            <Link
              to="/semesters"
              className="quick-access-card"
              key={semester}
            >
              <div className="quick-card-icon purple">
                <GraduationCap size={25} />
              </div>

              <h3>Semester {semester}</h3>

              <p>
                View academic resources and subjects.
              </p>

              <span className="quick-card-link">
                View semester <ArrowRight size={16} />
              </span>
            </Link>
          ))
        )}
      </div>

    </section>
  );
};
