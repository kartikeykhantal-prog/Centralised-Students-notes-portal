
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Layers3,
  Download,
  Sparkles,
  ShieldCheck,
  Users,
  Library
} from "lucide-react";

const features = [
  {
    icon: BookOpen,
    title: "Subject-wise notes",
    description:
      "Find learning materials organized around your subjects and academic modules."
  },
  {
    icon: Layers3,
    title: "Structured learning",
    description:
      "Navigate your academic resources through a clear semester-based structure."
  },
  {
    icon: Download,
    title: "Easy access",
    description:
      "Access and download available study materials whenever you need them."
  }
];

export const HomePage = () => {
  return (
    <div className="home-page">

      <section className="hero-page">
        <div className="hero-copy">
          <span className="header-note">
            <Sparkles size={15} />
            YOUR CAMPUS LEARNING COMPANION
          </span>

          <h1>
            Your learning resources.
            <br />
            <span>All in one place.</span>
          </h1>

          <p className="content-for-header">
            Access organized engineering notes, subject materials and
            academic resources through one centralized student portal.
          </p>

          <div className="hero-actions">
            <Link className="primary-button" to="/notes">
              Explore Notes
              <ArrowRight size={18} />
            </Link>

            <Link className="secondary-button" to="/about">
              Discover CampusNotes
            </Link>
          </div>

          <div className="hero-trust">
            <span>
              <ShieldCheck size={16} />
              Organized resources
            </span>
            <span>
              <GraduationCap size={16} />
              Student-focused
            </span>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-visual-glow" />

          <div className="hero-main-card">
            <div className="hero-card-top">
              <span className="hero-card-icon">
                <GraduationCap size={23} />
              </span>
              <span className="hero-card-status">
                Learning workspace
              </span>
            </div>

            <div className="hero-card-heading">
              <span>WELCOME TO</span>
              <h2>CampusNotes</h2>
              <p>Your academic resources, organized.</p>
            </div>

            <div className="hero-card-items">
              <div>
                <span className="hero-item-icon">
                  <BookOpen size={18} />
                </span>
                <span>
                  <strong>Study materials</strong>
                  <small>Subject-wise resources</small>
                </span>
                <ArrowRight size={16} />
              </div>

              <div>
                <span className="hero-item-icon">
                  <Library size={18} />
                </span>
                <span>
                  <strong>Notes library</strong>
                  <small>Organized academic content</small>
                </span>
                <ArrowRight size={16} />
              </div>

              <div>
                <span className="hero-item-icon">
                  <Users size={18} />
                </span>
                <span>
                  <strong>Campus community</strong>
                  <small>Learning in one place</small>
                </span>
                <ArrowRight size={16} />
              </div>
            </div>
          </div>

          <div className="hero-floating-card">
            <span className="hero-floating-icon">
              <Sparkles size={17} />
            </span>
            <span>
              <strong>Stay organized</strong>
              <small>Study with clarity</small>
            </span>
          </div>
        </div>
      </section>

      <section className="home-features">
        <div className="home-section-heading">
          <span className="eyebrow">BUILT FOR STUDENTS</span>
          <h2>A simpler way to study</h2>
          <p>
            Spend less time searching for material and more time
            focusing on your learning.
          </p>
        </div>

        <div className="home-feature-grid">
          {features.map(({ icon: Icon, title, description }) => (
            <article className="home-feature-card" key={title}>
              <span className="home-feature-icon">
                <Icon size={22} />
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-cta">
        <div>
          <span className="eyebrow">READY TO GET STARTED?</span>
          <h2>Make your study resources easier to access.</h2>
          <p>Explore the CampusNotes learning portal.</p>
        </div>

        <Link className="primary-button" to="/login">
          Get started
          <ArrowRight size={18} />
        </Link>
      </section>

    </div>
  );
};
