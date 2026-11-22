import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import { api } from "../api";
import { StatusMessage } from "../components/StatusMessage";
import "./LoginPage.css";

export const LoginPage = ({ onLogin, initialMode = "student" }) => {
  const navigate = useNavigate();

  const [mode, setMode] = useState(initialMode);
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({
    username: "",
    password: ""
  });
  const [state, setState] = useState({
    loading: false,
    error: "",
    message: ""
  });

  // Purely presentational — show/hide the password characters. No effect on auth.
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (event) => {
    event.preventDefault();

    setState({ loading: true, error: "", message: "" });

    try {
      const response =
        mode === "student" && registering
          ? await api.register({
            usn: form.username.trim().toUpperCase(),
            password: form.password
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
        message: ""
      });
    }
  };

  const changeMode = (newMode) => {
    setMode(newMode);
    setRegistering(false);
    setState({ loading: false, error: "", message: "" });
  };

  return (
    <div className="cn-auth">
      <div className="cn-auth-shell">

        {/* LEFT VISUAL PANEL */}
        <div className="cn-auth-visual">
          <span className="cn-visual-glow cn-glow-one" aria-hidden="true" />
          <span className="cn-visual-glow cn-glow-two" aria-hidden="true" />

          <Link className="cn-brand" to="/">
            <span className="cn-brand-mark">
              <GraduationCap size={22} />
            </span>
            <span>
              Campus<span>Notes</span>
            </span>
          </Link>

          <div className="cn-visual-content">
            <span className="cn-kicker">
              <Sparkles size={12} />
              CAMPUS NOTES HUB
            </span>

            <h1>
              Learn together.<br />
              <span>Go further.</span>
            </h1>

            <p className="cn-visual-description">
              Sign in to access subject-wise notes, revise with quizzes, and
              keep your study material organized in one place.
            </p>

            <div className="cn-study-scene">
              <span className="cn-scene-grid" aria-hidden="true" />
              <span className="cn-scene-orbit orbit-one" aria-hidden="true" />
              <span className="cn-scene-orbit orbit-two" aria-hidden="true" />

              <div className="cn-book-stack">
                <div className="cn-book book-back" />
                <div className="cn-book book-middle" />
                <div className="cn-book book-front">
                  <span className="cn-book-emblem">
                    <BookOpen size={17} />
                  </span>
                  <strong>MODULE 4</strong>
                  <small>SEM 5</small>
                </div>
                <span className="cn-book-shadow" aria-hidden="true" />
              </div>

              <div className="cn-floating-note cn-note-left">
                <span className="cn-note-icon">
                  <BookOpen size={15} />
                </span>
                <span>
                  <strong>500+ Notes</strong>
                  <small>Across every semester</small>
                </span>
              </div>

              <div className="cn-floating-note cn-note-right">
                <span className="cn-note-icon">
                  <MessageCircle size={15} />
                </span>
                <span>
                  <strong>AI Assistant</strong>
                  <small>Ask doubts anytime</small>
                </span>
              </div>
            </div>

            <div className="cn-learning-words">
              <span>NOTES</span>
              <i />
              <span>QUIZZES</span>
              <i />
              <span>PYQS</span>
            </div>
          </div>

          <div className="cn-visual-bottom">
            <span>
              <ShieldCheck size={14} />
              Trusted campus-wide
            </span>
            <span className="cn-bottom-dot" />
            <span>Updated every semester</span>
          </div>
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="cn-auth-form-side">
          <div className="cn-form-topline">
            <Link className="cn-form-mobile-brand" to="/">
              <GraduationCap size={20} />
              CampusNotes
            </Link>

            <span className="cn-secure-pill">
              <ShieldCheck size={13} />
              SECURE LOGIN
            </span>
          </div>

          <div className="cn-form-content">
            <span className="cn-form-icon">
              <GraduationCap size={22} />
            </span>

            <p className="cn-form-eyebrow">
              {mode === "admin"
                ? "ADMIN ACCESS"
                : mode === "teacher"
                ? "TEACHER ACCESS"
                : registering
                ? "NEW STUDENT ACCOUNT"
                : "STUDENT ACCESS"}
            </p>

            <div className="cn-form-heading">
              <h2>
                {mode === "admin"
                  ? "Welcome, administrator"
                  : mode === "teacher"
                  ? "Welcome, teacher"
                  : registering
                  ? "Create your account"
                  : "Welcome back"}
              </h2>

              <p>
                {mode === "admin"
                  ? "Manage notes and keep the portal up to date."
                  : mode === "teacher"
                  ? "Sign in to upload and manage your subject notes."
                  : registering
                  ? "Enter your authorized college USN and choose a password."
                  : "Sign in using your college USN and password."}
              </p>
            </div>

            <div className="cn-role-switch">
              <button
                type="button"
                className={mode === "student" ? "selected" : ""}
                onClick={() => changeMode("student")}
              >
                Student
              </button>
              <button
                type="button"
                className={mode === "teacher" ? "selected" : ""}
                onClick={() => changeMode("teacher")}
              >
                Teacher
              </button>
              <button
                type="button"
                className={mode === "admin" ? "selected" : ""}
                onClick={() => changeMode("admin")}
              >
                Admin
              </button>
            </div>

            <form className="cn-login-form" onSubmit={submit}>
              <div className="cn-field">
                <label htmlFor="username">
                  {mode === "student" ? "USN" : "Username"}
                </label>
                <input
                  id="username"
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
                <label htmlFor="password">Password</label>
                <div className="cn-password-wrap">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(event) =>
                      setForm({ ...form, password: event.target.value })
                    }
                    placeholder={
                      registering
                        ? "At least 8 characters"
                        : mode === "teacher"
                        ? "Teacher password"
                        : "Your password"
                    }
                    autoComplete={registering ? "new-password" : "current-password"}
                    minLength={mode === "student" && registering ? 8 : undefined}
                    required
                  />
                  <button
                    type="button"
                    className="cn-password-toggle"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button
                className="cn-submit-button"
                type="submit"
                disabled={state.loading}
              >
                {state.loading ? (
                  <Loader2 size={16} className="cn-spinner" />
                ) : (
                  <ArrowRight size={16} />
                )}
                {state.loading
                  ? "Please wait..."
                  : mode === "student" && registering
                  ? "Create account"
                  : "Sign in"}
              </button>

              {mode === "student" && (
                <button
                  className="cn-register-switch"
                  type="button"
                  onClick={() => setRegistering((current) => !current)}
                >
                  {registering
                    ? "Already have an account? Sign in"
                    : "New student? Create an account"}
                </button>
              )}

              <StatusMessage error={state.error} message={state.message} />
            </form>

            <p className="cn-form-security">
              <ShieldCheck size={13} />
              Your login is encrypted and never shared.
            </p>
          </div>

          <div className="cn-form-footer">
            <span>© 2026 Campus Notes</span>
            <Link to="/contact">Need help?</Link>
          </div>
        </div>
      </div>
    </div>
  );
};