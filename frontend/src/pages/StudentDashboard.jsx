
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
import { semesters } from "../data";

export const StudentDashboard = ({ user }) => {
  const availableSubjects = semesters.reduce(
    (total, semester) => total + semester.subjects.length,
    0
  );

  const currentSemester = semesters.find(
    (semester) => semester.subjects.length > 0
  );

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">STUDENT WORKSPACE</span>
          <h1>Welcome back, {user?.username || "Student"}! 👋</h1>
          <p>Your learning journey continues here. What would you like to study today?</p>
        </div>

        <div className="welcome-icon">
          <GraduationCap size={42} />
        </div>
      </div>

      <div className="student-stats">
        <div className="stat-card">
          <div className="stat-icon blue">
            <GraduationCap size={22} />
          </div>
          <div>
            <strong>8</strong>
            <span>Available semesters</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <BookOpen size={22} />
          </div>
          <div>
            <strong>{availableSubjects}</strong>
            <span>Subjects available</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <Library size={22} />
          </div>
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
          <div className="quick-card-icon blue">
            <BookMarked size={25} />
          </div>
          <h3>Semester Notes</h3>
          <p>Browse subjects and access your engineering study materials.</p>
          <span className="quick-card-link">
            Explore notes <ArrowRight size={16} />
          </span>
        </Link>

        <Link
          to={currentSemester ? `/subjects/${currentSemester.subjects[0].id}` : "/notes"}
          className="quick-access-card"
        >
          <div className="quick-card-icon purple">
            <FileText size={25} />
          </div>
          <h3>Subject Resources</h3>
          <p>Open available subject resources and module-wise materials.</p>
          <span className="quick-card-link">
            View subjects <ArrowRight size={16} />
          </span>
        </Link>

        <Link to="/notes" className="quick-access-card">
          <div className="quick-card-icon orange">
            <MessageCircle size={25} />
          </div>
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
          <h2>Explore semesters</h2>
          <p>Select a semester to browse its subjects and notes.</p>
        </div>

        <Link to="/notes" className="view-all-link">
          View all <ArrowRight size={16} />
        </Link>
      </div>

      <div className="dashboard-semester-grid">
        {semesters.map((semester, index) => (
          <Link
            to="/notes"
            key={semester.id}
            className="dashboard-semester-card"
          >
            <div className="semester-card-top">
              <span className="semester-number">
                {String(index + 1).padStart(2, "0")}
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
                {semester.subjects.length > 0 ? "Explore subjects" : "Coming soon"}
              </span>
              <ArrowRight size={16} />
            </div>
          </Link>
        ))}
      </div>

      <div className="dashboard-tip">
        <div className="tip-icon">
          <Sparkles size={22} />
        </div>
        <div>
          <strong>Make learning easier</strong>
          <p>Use your semester-wise study materials to keep your preparation organised.</p>
        </div>
      </div>
    </section>
  );
};
