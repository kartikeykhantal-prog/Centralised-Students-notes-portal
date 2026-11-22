
import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { api } from "./api";
import { Layout } from "./components/Layout";
import { FloatingAIChat } from "./components/FloatingAIChat";

import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { NotesPage } from "./pages/NotesPage";
import { SubjectPage } from "./pages/SubjectPage";
import { StudentDashboard } from "./pages/StudentDashboard";
import { AdminDashboard } from "./pages/AdminDashboard";
import { TeacherDashboard } from "./pages/TeacherDashboard";
import { TeachersPage } from "./pages/TeachersPage";
import { StudentManagementPage } from "./pages/StudentManagementPage";
import { BranchManagementPage } from "./pages/BranchManagementPage";
import { SubjectManagementPage } from "./pages/SubjectManagementPage";

const App = () => {
  const [user, setUser] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  useEffect(() => {
    api.restoreSession()
      .then((response) => setUser(response.data.user))
      .catch(() => setUser(null))
      .finally(() => setSessionLoading(false));
  }, []);

  if (sessionLoading) {
    return (
      <div className="app-loading">
        Loading Campus Notes...
      </div>
    );
  }

  return (
    <Layout user={user} setUser={setUser}>
      <>
        <Routes>
          <Route path="/" element={<HomePage />} />

          <Route
            path="/student-dashboard"
            element={
              user?.role === "student"
                ? <StudentDashboard user={user} />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/teacher-dashboard"
            element={
              user?.role === "teacher"
                ? <TeacherDashboard user={user} />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/admin-dashboard"
            element={
              ["admin", "superadmin"].includes(user?.role)
                ? <AdminDashboard user={user} />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/teacher-management"
            element={
              ["admin", "superadmin"].includes(user?.role)
                ? <TeachersPage />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/branch-management"
            element={
              ["admin", "superadmin"].includes(user?.role)
                ? <BranchManagementPage />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/student-management"
            element={
              ["admin", "superadmin"].includes(user?.role)
                ? <StudentManagementPage />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/subject-management"
            element={
              ["admin", "superadmin"].includes(user?.role)
                ? <SubjectManagementPage />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/notes"
            element={
              user
                ? <NotesPage user={user} />
                : <Navigate to="/login" replace />
            }
          />

          <Route path="/about" element={<AboutPage />} />

          <Route path="/contact" element={<ContactPage />} />

          <Route
            path="/login"
            element={
              <LoginPage
                onLogin={setUser}
                initialMode="student"
              />
            }
          />

          <Route
            path="/admin"
            element={
              <LoginPage
                onLogin={setUser}
                initialMode="admin"
              />
            }
          />

          <Route
            path="/subjects/:subjectId"
            element={
              user ? (
                <SubjectPage
                  user={user}
                  isAdmin={["admin", "superadmin"].includes(user.role)}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>

        {/* Shared AI assistant for student, teacher and admin dashboards */}
        {user && <FloatingAIChat user={user} />}
      </>
    </Layout>
  );
};

export default App;
