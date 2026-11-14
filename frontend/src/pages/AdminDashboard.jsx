
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  Users,
  BookOpen,
  Layers,
  ArrowRight,
  Network,
  ShieldCheck,
  RefreshCw,
  UserPlus,
  FileSpreadsheet
} from "lucide-react";
import { api } from "../api";

export const AdminDashboard = ({ user }) => {
  const [teachers, setTeachers] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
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
      setError(err.message || "Unable to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const totalSubjects = semesters.reduce(
    (total, semester) => total + (semester.subjects?.length || 0),
    0
  );

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">SUPER ADMIN WORKSPACE</span>
          <h1>Welcome back, {user?.username || "Admin"}! 👋</h1>
          <p>Manage your academic platform, teachers and learning resources.</p>
        </div>

        <div className="welcome-icon">
          <ShieldCheck size={42} />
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
            <Layers size={22} />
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
            <strong>{loading ? "—" : totalSubjects}</strong>
            <span>Available subjects</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="dashboard-tip">
          <p>{error}</p>
          <button onClick={loadDashboard} className="view-all-link">
            Try again <RefreshCw size={15} />
          </button>
        </div>
      )}

      <div className="dashboard-section-heading">
        <div>
          <span className="dashboard-eyebrow">ADMINISTRATION</span>
          <h2>Management centre</h2>
          <p>Manage the people and academic structure of your platform.</p>
        </div>
      </div>

      <div className="quick-access-grid">
        <Link to="/teacher-management" className="quick-access-card">
          <div className="quick-card-icon blue">
            <Users size={25} />
          </div>
          <h3>Teacher Management</h3>
          <p>Create teacher accounts and manage their semester and subject assignments.</p>
          <span className="quick-card-link">
            Manage teachers <ArrowRight size={16} />
          </span>
        </Link>

        <Link to="/student-management" className="quick-access-card">
          <div className="quick-card-icon green">
            <FileSpreadsheet size={25} />
          </div>
          <h3>Student Management</h3>
          <p>Upload the authorized student roster and manage student access.</p>
          <span className="quick-card-link">
            Manage students <ArrowRight size={16} />
          </span>
        </Link>
        <Link to="/subject-management"    className="quick-access-card">
          <div className="quick-card-icon orange">
            <BookOpen size={25} />
          </div>
          <h3>Subject Management</h3>
          <p>Create subjects and assign them to one or multiple engineering branches.</p>
          <span className="quick-card-link">
            Manage subjects <ArrowRight size={16} />
          </span>
        </Link>

        <Link to="/branch-management" className="quick-access-card">
          <div className="quick-card-icon purple">
            <Network size={25} />
          </div>
          <h3>Branch Management</h3>
          <p>Add and manage engineering branches for your college.</p>
          <span className="quick-card-link">
            Manage branches <ArrowRight size={16} />
          </span>
        </Link>

        <Link to="/semesters" className="quick-access-card">
          <div className="quick-card-icon purple">
            <GraduationCap size={25} />
          </div>
          <h3>Academic Management</h3>
          <p>Organise semesters, subjects and academic information.</p>
          <span className="quick-card-link">
            Manage academics <ArrowRight size={16} />
          </span>
        </Link>

        <Link to="/notes" className="quick-access-card">
          <div className="quick-card-icon orange">
            <BookOpen size={25} />
          </div>
          <h3>Study Materials</h3>
          <p>Browse uploaded notes and available learning resources.</p>
          <span className="quick-card-link">
            View resources <ArrowRight size={16} />
          </span>
        </Link>
      </div>

      <div className="dashboard-section-heading semester-section-heading">
        <div>
          <span className="dashboard-eyebrow">TEACHING FACULTY</span>
          <h2>Recent teachers</h2>
          <p>Recently registered teacher accounts.</p>
        </div>

        <Link to="/teacher-management" className="view-all-link">
          View all <ArrowRight size={16} />
        </Link>
      </div>

      <div className="admin-teacher-list">
        {loading ? (
          <p>Loading teacher information...</p>
        ) : teachers.length === 0 ? (
          <div className="dashboard-tip">
            <UserPlus size={22} />
            <p>No teachers registered yet. Create your first teacher account.</p>
          </div>
        ) : (
          teachers.slice(0, 5).map((teacher) => (
            <div className="admin-teacher-row" key={teacher._id || teacher.id}>
              <div className="teacher-avatar">
                {(teacher.username?.[0] || "T").toUpperCase()}
              </div>

              <div className="admin-teacher-info">
                <strong>{teacher.username}</strong>
                <span>
                  {(teacher.assignedSemesters || []).length} assigned semesters
                  {" · "}
                  {(teacher.assignedSubjects || []).length} assigned subjects
                </span>
              </div>

              <span className="teacher-status">Teacher</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
