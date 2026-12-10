
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  Library,
  MessageCircle,
  ArrowRight,
  FileText,
  Sparkles,
  BookMarked
} from "lucide-react";
import { api } from "../api";

export const StudentDashboard = ({ user }) => {
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadAcademicData = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.getSemesters();

        const normalized = (response.data || []).map((semester) => ({
          ...semester,
          id: semester.id || `semester${semester.number}`,
          subjects: (semester.subjects || []).map((subject) => ({
            ...subject,
            id: subject.subjectId || subject.id
          }))
        }));

        setSemesters(normalized);
      } catch (err) {
        setError(err.message || "Unable to load academic information.");
      } finally {
        setLoading(false);
      }
    };

    loadAcademicData();
  }, []);

  const availableSubjects = semesters.reduce(
    (total, semester) => total + semester.subjects.length,
    0
  );

  const academicYear = semesters.length
    ? Math.ceil(Number(semesters[0].number) / 2)
    : null;

  const firstSubject = semesters
    .flatMap((semester) => semester.subjects)[0];

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">STUDENT WORKSPACE</span>
          <h1>Welcome back, {user?.name || user?.username || "Student"}! 👋</h1>
          <p>
            Your learning journey continues here. What would you like to study today?
          </p>
          {academicYear && <p><strong>Academic Year {academicYear}</strong></p>}
        </div>
        <div className="welcome-icon">
          <GraduationCap size={42} />
        </div>
      </div>

      <div className="student-stats">
        <div className="stat-card">
          <div className="stat-icon blue"><GraduationCap size={22} /></div>
          <div>
            <strong>{loading ? "..." : semesters.length}</strong>
            <span>Available semesters</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple"><BookOpen size={22} /></div>
          <div>
            <strong>{loading ? "..." : availableSubjects}</strong>
            <span>Subjects available</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green"><Library size={22} /></div>
          <div>
            <strong>Notes</strong>
            <span>Study material library</span>
          </div>
        </div>
      </div>

      <div className="dashboard-section-heading">
        <div>
          <span className="dashboard-eyebrow">YOUR RESOURCES</span>
          <h2>Quick access</h2>
        </div>
      </div>

      <div className="quick-access-grid">
        <Link to="/notes" className="quick-access-card">
          <div className="quick-card-icon blue"><BookMarked size={25} /></div>
          <h3>Semester Notes</h3>
          <p>Browse subjects and access your engineering study materials.</p>
          <span className="quick-card-link">
            Explore notes <ArrowRight size={16} />
          </span>
        </Link>

        <Link
          to={firstSubject ? `/subjects/${firstSubject.id}` : "/notes"}
          className="quick-access-card"
        >
          <div className="quick-card-icon purple"><FileText size={25} /></div>
          <h3>Subject Resources</h3>
          <p>Open available subject resources and module-wise materials.</p>
          <span className="quick-card-link">
            View subjects <ArrowRight size={16} />
          </span>
        </Link>

        <Link to="/notes" className="quick-access-card">
          <div className="quick-card-icon orange"><MessageCircle size={25} /></div>
          <h3>AI Study Assistant</h3>
          <p>Continue to your subject library to access available study resources.</p>
          <span className="quick-card-link">
            Explore resources <ArrowRight size={16} />
          </span>
        </Link>
      </div>

      <div className="dashboard-section-heading semester-section-heading">
        <div>
          <span className="dashboard-eyebrow">ACADEMIC CONTENT</span>
          <h2>{academicYear ? `Year ${academicYear} Semesters` : "Your Semesters"}</h2>
          <p>Your branch-specific subjects for the current academic year.</p>
        </div>
      </div>

      {loading ? (
        <div className="semester-empty">Loading your academic information...</div>
      ) : error ? (
        <div className="semester-empty"><strong>{error}</strong></div>
      ) : semesters.length > 0 ? (
        <div className="dashboard-semester-grid">
          {semesters.map((semester) => (
            <Link
              to={`/notes?semester=${semester.number}`}
              key={semester.id}
              className="dashboard-semester-card"
            >
              <div className="semester-card-top">
                <span className="semester-number">
                  {String(semester.number).padStart(2, "0")}
                </span>
                <GraduationCap size={21} />
              </div>

              <h3>{semester.title}</h3>
              <p>
                {semester.subjects.length}{" "}
                {semester.subjects.length === 1 ? "subject" : "subjects"} available
              </p>

              <div className="semester-card-bottom">
                <span>
                  {semester.subjects.length > 0
                    ? "Explore subjects"
                    : "No subjects assigned yet"}
                </span>
                <ArrowRight size={16} />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="semester-empty">
          <strong>No academic semesters available.</strong>
          <span>Contact the administrator to check your semester settings.</span>
        </div>
      )}

      <div className="dashboard-tip">
        <div className="tip-icon"><Sparkles size={22} /></div>
        <div>
          <strong>Make learning easier</strong>
          <p>
            Use your semester-wise study materials to keep your preparation organised.
          </p>
        </div>
      </div>
    </section>
  );
};
