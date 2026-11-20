
import { useState } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate
} from "react-router-dom";

import {
  BookOpen,
  LayoutDashboard,
  Library,
  MessageCircle,
  Users,
  GraduationCap,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  ChevronRight
} from "lucide-react";

import { api } from "../api";
import { useTheme } from "../context/ThemeContext";

export const Layout = ({ children, user, setUser }) => {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLoggedIn = Boolean(user);
  const role = user?.role;
  const isSuperAdmin = ["admin", "superadmin"].includes(role);

  const username = user?.username || "User";
  const userInitial = username.charAt(0).toUpperCase();

  const roleLabel = isSuperAdmin
    ? "Super Admin"
    : role === "teacher"
      ? "Teacher"
      : role === "student"
        ? "Student"
        : role || "User";

  // Preserve the existing role-based navigation.
  const navigation = isSuperAdmin
    ? [
        {
          label: "Dashboard",
          path: "/admin-dashboard",
          icon: LayoutDashboard
        },
        {
          label: "Teachers",
          path: "/teacher-management",
          icon: Users
        },
        {
          label: "Notes Library",
          path: "/notes",
          icon: Library
        }
      ]
    : role === "teacher"
      ? [
          {
            label: "Dashboard",
            path: "/teacher-dashboard",
            icon: LayoutDashboard
          },
          {
            label: "My Subjects",
            path: "/teacher-subjects",
            icon: BookOpen
          }
        ]
      : [
          {
            label: "Dashboard",
            path: "/student-dashboard",
            icon: LayoutDashboard
          },
          {
            label: "Semesters",
            path: "/semesters",
            icon: GraduationCap
          },
          {
            label: "Notes Library",
            path: "/notes",
            icon: Library
          },
          {
            label: "AI Assistant",
            path: "/ai-assistant",
            icon: MessageCircle
          }
        ];

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      setUser(null);
      navigate("/");
    }
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen((previous) => !previous);
  };

  const activePage = navigation.find(
    (item) =>
      location.pathname === item.path ||
      location.pathname.startsWith(`${item.path}/`)
  );

  const pageTitle = activePage?.label || "Workspace";

  // Public website layout.
  if (!isLoggedIn) {
    return (
      <div className="app-shell public-shell">
        <nav className="public-nav">
          <div className="public-nav-inner">

            <Link className="brand-logo" to="/">
              <span className="brand-icon">
                <GraduationCap size={23} />
              </span>

              <span>
                Campus<span className="brand-highlight">Notes</span>
              </span>
            </Link>

            <div className="public-nav-links">
              <NavLink to="/" end>
                Home
              </NavLink>

              <NavLink to="/notes">
                Notes
              </NavLink>

              <NavLink to="/about">
                About
              </NavLink>

              <NavLink to="/contact">
                Contact
              </NavLink>
            </div>

            <div className="public-nav-actions">

              <button
                className="icon-button"
                onClick={toggleTheme}
                type="button"
                aria-label={
                  theme === "dark"
                    ? "Switch to light mode"
                    : "Switch to dark mode"
                }
                title={
                  theme === "dark"
                    ? "Light mode"
                    : "Dark mode"
                }
              >
                {theme === "dark" ? (
                  <Sun size={19} />
                ) : (
                  <Moon size={19} />
                )}
              </button>

              <Link className="nav-signin" to="/login">
                Sign in
              </Link>

              <Link className="nav-get-started" to="/login">
                Get started
              </Link>

            </div>
          </div>
        </nav>

        <main className="page-content">
          {children}
        </main>

        <footer className="public-footer">
          © 2026 Campus Notes · Built for better learning
        </footer>
      </div>
    );
  }

  // Authenticated dashboard layout.
  return (
    <div className="dashboard-shell">

      {mobileMenuOpen && (
        <button
          className="sidebar-overlay"
          onClick={closeMobileMenu}
          aria-label="Close navigation"
          type="button"
        />
      )}

      <aside
        className={`dashboard-sidebar ${
          mobileMenuOpen ? "sidebar-open" : ""
        }`}
        aria-label="Dashboard navigation"
      >

        <Link
          className="sidebar-brand"
          to="/"
          onClick={closeMobileMenu}
        >
          <span className="brand-icon">
            <GraduationCap size={23} />
          </span>

          <span>
            Campus<span className="brand-highlight">Notes</span>
          </span>
        </Link>

        <div className="sidebar-section-label">
          WORKSPACE
        </div>

        <nav className="sidebar-navigation">

          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                `sidebar-link ${
                  isActive ? "sidebar-link-active" : ""
                }`
              }
            >
              <Icon
                size={19}
                strokeWidth={1.8}
              />

              <span>{label}</span>

              <ChevronRight
                className="sidebar-chevron"
                size={15}
              />
            </NavLink>
          ))}

        </nav>

        <div className="sidebar-bottom">

          <div className="sidebar-user-card">

            <div
              className="user-avatar"
              aria-label={`${username}'s avatar`}
            >
              {userInitial}
            </div>

            <div className="sidebar-user-info">
              <strong>{username}</strong>
              <span>{roleLabel}</span>
            </div>

          </div>

          <button
            className="sidebar-logout"
            onClick={handleLogout}
            type="button"
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>

        </div>
      </aside>

      <div className="dashboard-main">

        <header className="dashboard-topbar">

          <div className="topbar-left">

            <button
              className="mobile-menu-button"
              onClick={toggleMobileMenu}
              aria-label={
                mobileMenuOpen
                  ? "Close navigation"
                  : "Open navigation"
              }
              aria-expanded={mobileMenuOpen}
              type="button"
            >
              {mobileMenuOpen ? (
                <X size={21} />
              ) : (
                <Menu size={21} />
              )}
            </button>

            <div>
              <div className="topbar-eyebrow">
                CAMPUS NOTES / WORKSPACE
              </div>

              <h2>{pageTitle}</h2>
            </div>

          </div>

          <div className="topbar-actions">

            <button
              className="icon-button"
              onClick={toggleTheme}
              type="button"
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                theme === "dark"
                  ? "Light mode"
                  : "Dark mode"
              }
            >
              {theme === "dark" ? (
                <Sun size={19} />
              ) : (
                <Moon size={19} />
              )}
            </button>

            <div className="topbar-profile">

              <div className="profile-avatar">
                {userInitial}
              </div>

              <div className="profile-details">
                <strong>{username}</strong>
                <span>{roleLabel}</span>
              </div>

            </div>

          </div>
        </header>

        <main className="dashboard-content">
          {children}
        </main>

      </div>
    </div>
  );
};
