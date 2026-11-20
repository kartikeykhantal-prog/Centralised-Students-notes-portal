
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Users,
  LockKeyhole,
  ArrowRight,
  Sparkles,
  Eye,
  EyeOff,
  NotebookTabs,
  LibraryBig,
  PencilLine,
} from "lucide-react";

import { api } from "../api";
import { StatusMessage } from "../components/StatusMessage";
import "./LoginPage.css";

export const LoginPage = ({ onLogin, initialMode = "student" }) => {
  const navigate = useNavigate();

  const [mode, setMode] = useState(initialMode);
  const [registering, setRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    username: "",
    password: "",
  });

  const [state, setState] = useState({
    loading: false,
    error: "",
    message: "",
  });

  const submit = async (event) => {
    event.preventDefault();

    setState({ loading: true, error: "", message: "" });

    try {
      const response =
        mode === "student" && registering
          ? await api.register({
              usn: form.username.trim().toUpperCase(),
              password: form.password,
            })
          : await api.login(form);

      const user = response.data.user;
      onLogin(user);

      if (user.role === "student") {
        navigate("/student-dashboard");
      } else if (user.role === "teacher") {
        navigate("/teacher-dashboard");
      } else if (user.role === "admin") {
        navigate("/admin-dashboard");
      } else {
        throw new Error("Unknown account role.");
      }
    } catch (error) {
      setState({
        loading: false,
        error: error.message,
        message: "",
      });
    }
  };

  const changeMode = (newMode) => {
    setMode(newMode);
    setRegistering(false);
    setShowPassword(false);
    setForm({ username: "", password: "" });
    setState({ loading: false, error: "", message: "" });
  };

  const modeDetails = {
    student: {
      icon: GraduationCap,
      label: "STUDENT PORTAL",
      title: "Your next chapter starts here.",
      description:
        "All your notes, subjects and learning resources, together in one place.",
    },
    teacher: {
      icon: BookOpen,
      label: "TEACHER PORTAL",
      title: "Make knowledge go further.",
      description:
        "Your teaching workspace for managing subjects and sharing learning resources.",
    },
    admin: {
      icon: ShieldCheck,
      label: "ADMIN PORTAL",
      title: "Your campus, in control.",
      description:
        "Manage academic resources and keep your campus learning environment organized.",
    },
  };

  const ModeIcon = modeDetails[mode].icon;

  return (
    <main className="cn-auth">
      <div className="cn-auth-shell">
        <section className="cn-auth-visual">
          <div className="cn-visual-glow cn-glow-one" />
          <div className="cn-visual-glow cn-glow-two" />

          <Link to="/" className="cn-brand">
            <span className="cn-brand-mark">
              <GraduationCap size={25} strokeWidth={2.2} />
            </span>
            <span>
              Campus<span>Notes</span>
            </span>
          </Link>

          <div className="cn-visual-content">
            <div className="cn-kicker">
              <Sparkles size={15} />
              YOUR PERSONAL LEARNING SPACE
            </div>

            <h1>
              Make every
              <br />
              study session
              <br />
              <span>count.</span>
            </h1>

            <p className="cn-visual-description">
              Your notes, resources and academic journey,
              beautifully organized in one place.
            </p>

            <div className="cn-learning-words">
              <span>KNOWLEDGE</span>
              <i />
              <span>EXPLORE</span>
              <i />
              <span>LEARN</span>
            </div>

            <div className="cn-study-scene" aria-hidden="true">
              <div className="cn-scene-grid" />

              <div className="cn-floating-note cn-note-left">
                <span className="cn-note-icon">
                  <NotebookTabs size={18} />
                </span>
                <span>
                  <strong>Smart notes</strong>
                  <small>Learn at your pace</small>
                </span>
              </div>

              <div className="cn-book-stack">
                <div className="cn-book book-back">
                  <span>YOUR IDEAS</span>
                </div>
                <div className="cn-book book-middle">
                  <span>KEEP LEARNING</span>
                </div>
                <div className="cn-book book-front">
                  <div className="cn-book-emblem">
                    <GraduationCap size={35} />
                  </div>
                  <strong>CampusNotes</strong>
                  <small>LEARN · GROW · ACHIEVE</small>
                </div>
                <div className="cn-book-shadow" />
              </div>

              <div className="cn-floating-note cn-note-right">
                <span className="cn-note-icon">
                  <PencilLine size={18} />
                </span>
                <span>
                  <strong>Stay prepared</strong>
                  <small>One step ahead</small>
                </span>
              </div>

              <div className="cn-scene-orbit orbit-one" />
              <div className="cn-scene-orbit orbit-two" />
            </div>
          </div>

          <div className="cn-visual-bottom">
            <span>
              <LibraryBig size={16} />
              YOUR LEARNING SPACE AWAITS
            </span>
            <span className="cn-bottom-dot" />
            <span>© 2026 CampusNotes</span>
          </div>
        </section>

        <section className="cn-auth-form-side">
          <div className="cn-form-topline">
            <span className="cn-form-mobile-brand">
              <GraduationCap size={20} />
              CampusNotes
            </span>

            <span className="cn-secure-pill">
              <LockKeyhole size={13} />
              SECURE PORTAL
            </span>
          </div>

          <div className="cn-form-content">
            <div className="cn-form-icon">
              <ModeIcon size={25} strokeWidth={1.8} />
            </div>

            <div className="cn-form-heading">
              <span className="cn-form-eyebrow">
                {modeDetails[mode].label}
              </span>

              <h2>
                {mode === "admin"
                  ? "Welcome, administrator."
                  : mode === "teacher"
                    ? "Welcome, teacher."
                    : registering
                      ? "Create your account."
                      : "Welcome back."}
              </h2>

              <p>
                {mode === "admin"
                  ? "Sign in to manage your campus portal."
                  : mode === "teacher"
                    ? "Access your teaching workspace."
                    : registering
                      ? "Use your authorized college USN to get started."
                      : "Sign in using your college USN and password."}
              </p>
            </div>

            <div
              className="cn-role-switch"
              aria-label="Choose account type"
            >
              {["student", "teacher", "admin"].map((role) => (
                <button
                  key={role}
                  type="button"
                  className={mode === role ? "selected" : ""}
                  onClick={() => changeMode(role)}
                >
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </button>
              ))}
            </div>

            <form className="cn-login-form" onSubmit={submit}>
              <div className="cn-field">
                <label htmlFor="cn-username">
                  {mode === "student" ? "College USN" : "Username"}
                </label>

                <input
                  id="cn-username"
                  type="text"
                  value={form.username}
                  onChange={(event) =>
                    setForm({ ...form, username: event.target.value })
                  }
                  placeholder={
                    mode === "student"
                      ? "Enter your college USN"
                      : mode === "admin"
                        ? "Admin username"
                        : "Teacher username"
                  }
                  autoComplete="username"
                  required
                />
              </div>

              <div className="cn-field">
                <label htmlFor="cn-password">Password</label>

                <div className="cn-password-wrap">
                  <input
                    id="cn-password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(event) =>
                      setForm({ ...form, password: event.target.value })
                    }
                    placeholder={
                      registering
                        ? "At least 8 characters"
                        : "Enter your password"
                    }
                    autoComplete={
                      registering ? "new-password" : "current-password"
                    }
                    minLength={
                      mode === "student" && registering ? 8 : undefined
                    }
                    required
                  />

                  <button
                    type="button"
                    className="cn-password-toggle"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              <button
                className="cn-submit-button"
                type="submit"
                disabled={state.loading}
              >
                {state.loading
                  ? "Please wait..."
                  : mode === "student" && registering
                    ? "Create account"
                    : "Sign in to CampusNotes"}

                {!state.loading && <ArrowRight size={18} />}
              </button>

              {mode === "student" && (
                <button
                  className="cn-register-switch"
                  type="button"
                  onClick={() => {
                    setRegistering((current) => !current);
                    setShowPassword(false);
                    setState({
                      loading: false,
                      error: "",
                      message: "",
                    });
                  }}
                >
                  {registering
                    ? "Already have an account? Sign in"
                    : "New student? Create an account"}
                </button>
              )}

              <StatusMessage
                error={state.error}
                message={state.message}
              />
            </form>

            <div className="cn-form-security">
              <LockKeyhole size={14} />
              Your account and academic information are protected.
            </div>
          </div>

          <div className="cn-form-footer">
            <span>© 2026 CampusNotes</span>
            <span>Made for better learning.</span>
          </div>
        </section>
      </div>
    </main>
  );
};
