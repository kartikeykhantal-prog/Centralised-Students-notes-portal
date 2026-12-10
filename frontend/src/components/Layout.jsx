import { SpeedInsights } from "@vercel/speed-insights/react"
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
import NotificationBell from "./NotificationBell";
import { useTheme } from "../context/ThemeContext";

export const Layout = ({ children, user, setUser }) => {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLoggedIn = Boolean(user);

  const role = user?.role;
  const isSuperAdmin = ["admin", "superadmin"].includes(role);

  // Admin sidebar: Semesters removed.
  const navigation = isSuperAdmin
    ? [
        { label: "Dashboard", path: "/admin-dashboard", icon: LayoutDashboard },
        { label: "Teachers", path: "/teacher-management", icon: Users },
        { label: "Notes Library", path: "/notes", icon: Library }
      ]
    : role === "teacher"
    ? [
        { label: "Dashboard", path: "/teacher-dashboard", icon: LayoutDashboard },
        { label: "My Subjects", path: "/teacher-subjects", icon: BookOpen }
      ]
    : [
        { label: "Dashboard", path: "/student-dashboard", icon: LayoutDashboard },
        { label: "Semesters", path: "/semesters", icon: GraduationCap },
        { label: "Notes Library", path: "/notes", icon: Library },
        { label: "AI Assistant", path: "/ai-assistant", icon: MessageCircle }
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

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const displayName = user?.name || user?.username || "User";
  const initial = displayName.charAt(0).toUpperCase();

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
              <NavLink to="/notes">Notes</NavLink>
              <NavLink to="/about">About</NavLink>
              <NavLink to="/contact">Contact</NavLink>
            </div>

            <div className="public-nav-actions">
              <button
                className="icon-button"
                onClick={toggleTheme}
                type="button"
                aria-label="Toggle theme"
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

        <main className="page-content">{children}</main>

        <footer className="public-footer">
          © 2026 Campus Notes · Built for better learning
        </footer>
      </div>
    );
  }

  return (
    <div className="dashboard-shell">
      {mobileMenuOpen && (
        <button
          className="sidebar-overlay"
          onClick={closeMobileMenu}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={`dashboard-sidebar ${
          mobileMenuOpen ? "sidebar-open" : ""
        }`}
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

        <div className="sidebar-section-label">WORKSPACE</div>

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
              <Icon size={19} strokeWidth={1.8} />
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
            <div className="user-avatar" aria-hidden="true">
              {initial}
            </div>

            <div className="sidebar-user-info">
              <strong>{displayName}</strong>
              <span>
                {role === "admin" ? "Super Admin" : role}
              </span>
            </div>
          </div>

          <button
            className="sidebar-logout"
            onClick={handleLogout}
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
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation"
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

              <h2>
                {navigation.find(
                  (item) => item.path === location.pathname
                )?.label || "Workspace"}
              </h2>
            </div>
          </div>

          <div className="topbar-actions">
            {role === "student" && <NotificationBell />}
            <button
              className="icon-button"
              onClick={toggleTheme}
              type="button"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun size={19} />
              ) : (
                <Moon size={19} />
              )}
            </button>

            <div className="topbar-profile">
              <div className="profile-avatar">{initial}</div>

              <div className="profile-details">
                <strong>{displayName}</strong>
                <span>
                  {isSuperAdmin ? "Super Admin" : role}
                </span>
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