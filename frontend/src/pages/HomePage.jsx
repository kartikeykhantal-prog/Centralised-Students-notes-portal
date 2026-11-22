
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Users,
  GraduationCap,
  FileText,
  ShieldCheck,
  Sparkles,
  Layers,
  Library
} from "lucide-react";
import "./HomePage.css";

const highlights = [
  {
    icon: BookOpen,
    title: "Organized Study Notes",
    description:
      "Access subject-wise and module-wise notes designed around your branch and semester."
  },
  {
    icon: BrainCircuit,
    title: "AI Study Assistant",
    description:
      "Clear your doubts, explore important topics and practice with AI-powered quizzes."
  },
  {
    icon: FileText,
    title: "Previous Year Questions",
    description:
      "Prepare smarter with previous year question papers and exam-focused resources."
  },
  {
    icon: Users,
    title: "Made for Your Campus",
    description:
      "A centralized academic platform connecting students, teachers and administrators."
  }
];

const steps = [
  {
    number: "01",
    title: "Create your account",
    description: "Register using your authorized student credentials."
  },
  {
    number: "02",
    title: "Choose your subjects",
    description: "Explore learning resources based on your branch and semester."
  },
  {
    number: "03",
    title: "Learn and practice",
    description: "Read notes, solve questions and ask the AI assistant."
  }
];

export function HomePage() {
  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero-glow home-glow-one" />
        <div className="home-hero-glow home-glow-two" />

        <div className="home-container home-hero-content">
          <div className="home-hero-copy">
            <div className="home-eyebrow">
              <Sparkles size={15} />
              YOUR CAMPUS. YOUR LEARNING SPACE.
            </div>

            <h1>
              Your academic journey,
              <span> all in one place.</span>
            </h1>

            <p className="home-hero-description">
              Study smarter with organized engineering notes, previous year
              questions and an AI-powered study assistant — everything you
              need for your academic journey.
            </p>

            <div className="home-hero-actions">
              <Link to="/register" className="home-button home-button-primary">
                Get Started <ArrowRight size={18} />
              </Link>

              <Link to="/login" className="home-button home-button-secondary">
                Student Login
              </Link>
            </div>

            <div className="home-trust-line">
              <ShieldCheck size={17} />
              <span>A centralized learning platform for your campus</span>
            </div>
          </div>

          <div className="home-hero-visual">
            <div className="home-dashboard-card">
              <div className="home-dashboard-top">
                <div className="home-dashboard-brand">
                  <div className="home-brand-icon">
                    <GraduationCap size={22} />
                  </div>
                  <div>
                    <strong>CampusNotes</strong>
                    <span>Your learning dashboard</span>
                  </div>
                </div>
                <span className="home-live-dot">●</span>
              </div>

              <div className="home-dashboard-welcome">
                <span>YOUR LEARNING SPACE</span>
                <h3>Learn at your own pace.</h3>
                <p>Everything you need to stay ahead.</p>
              </div>

              <div className="home-dashboard-resources">
                <div className="home-resource-item">
                  <div className="home-resource-icon resource-blue">
                    <Library size={20} />
                  </div>
                  <div>
                    <strong>Study Notes</strong>
                    <span>Organized learning material</span>
                  </div>
                  <ArrowRight size={17} />
                </div>

                <div className="home-resource-item">
                  <div className="home-resource-icon resource-purple">
                    <BrainCircuit size={20} />
                  </div>
                  <div>
                    <strong>AI Assistant</strong>
                    <span>Learn with intelligent support</span>
                  </div>
                  <ArrowRight size={17} />
                </div>

                <div className="home-resource-item">
                  <div className="home-resource-icon resource-orange">
                    <FileText size={20} />
                  </div>
                  <div>
                    <strong>Question Papers</strong>
                    <span>Practice for your exams</span>
                  </div>
                  <ArrowRight size={17} />
                </div>
              </div>

              <div className="home-dashboard-footer">
                <Sparkles size={16} />
                <span>Your next step towards better learning.</span>
              </div>
            </div>

            <div className="home-floating-card">
              <div className="home-floating-icon">
                <Layers size={20} />
              </div>
              <div>
                <strong>One organized platform</strong>
                <span>Notes · Subjects · AI · PYQs</span>
              </div>
            </div>
          </div>
        </div>

        <div className="home-container home-hero-bottom">
          <span>BUILT FOR STUDENTS</span>
          <div />
          <span>POWERED BY LEARNING</span>
          <div />
          <span>DESIGNED FOR YOUR CAMPUS</span>
        </div>
      </section>

      <section className="home-section home-features">
        <div className="home-container">
          <div className="home-section-heading">
            <span className="home-section-label">EVERYTHING IN ONE PLACE</span>
            <h2>
              Make studying <span>simpler.</span>
            </h2>
            <p>
              Spend less time searching for resources and more time
              understanding what matters.
            </p>
          </div>

          <div className="home-feature-grid">
            {highlights.map(({ icon: Icon, title, description }, index) => (
              <article className="home-feature-card" key={title}>
                <div className={`home-feature-icon feature-icon-${index + 1}`}>
                  <Icon size={24} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="home-feature-number">
                  0{index + 1}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section home-learning">
        <div className="home-container home-learning-layout">
          <div className="home-learning-copy">
            <span className="home-section-label">A BETTER WAY TO STUDY</span>
            <h2>
              Focus on learning.
              <span> We'll organize the rest.</span>
            </h2>
            <p>
              Your academic resources are organized around your branch,
              semester and subjects, helping you find the right material
              without unnecessary searching.
            </p>

            <div className="home-learning-points">
              <div>
                <ShieldCheck size={19} />
                <span>Structured academic resources</span>
              </div>
              <div>
                <Layers size={19} />
                <span>Branch and semester-based learning</span>
              </div>
              <div>
                <BrainCircuit size={19} />
                <span>AI-powered academic assistance</span>
              </div>
            </div>

            <Link to="/notes" className="home-text-link">
              Explore study resources <ArrowRight size={18} />
            </Link>
          </div>

          <div className="home-learning-art">
            <div className="home-learning-orbit orbit-one" />
            <div className="home-learning-orbit orbit-two" />
            <div className="home-learning-center">
              <GraduationCap size={54} />
              <strong>Learn.</strong>
              <span>Grow. Succeed.</span>
            </div>
            <div className="home-learning-tag learning-tag-one">
              <BookOpen size={17} /> Notes
            </div>
            <div className="home-learning-tag learning-tag-two">
              <BrainCircuit size={17} /> AI Learning
            </div>
            <div className="home-learning-tag learning-tag-three">
              <FileText size={17} /> PYQs
            </div>
          </div>
        </div>
      </section>

      <section className="home-section home-how">
        <div className="home-container">
          <div className="home-section-heading">
            <span className="home-section-label">GETTING STARTED</span>
            <h2>Three steps. <span>One smarter journey.</span></h2>
            <p>Getting started with your academic resources is simple.</p>
          </div>

          <div className="home-steps-grid">
            {steps.map((step) => (
              <article className="home-step-card" key={step.number}>
                <span className="home-step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-cta-section">
        <div className="home-container">
          <div className="home-cta-card">
            <div className="home-cta-content">
              <span className="home-section-label">START YOUR JOURNEY</span>
              <h2>Ready to make your learning experience better?</h2>
              <p>
                Join your campus learning space and get your academic
                resources organized in one place.
              </p>
              <div className="home-hero-actions">
                <Link to="/register" className="home-button home-button-primary">
                  Create Account <ArrowRight size={18} />
                </Link>
                <Link to="/login" className="home-cta-login">
                  Already registered? Log in
                </Link>
              </div>
            </div>
            <div className="home-cta-decoration">
              <GraduationCap size={115} strokeWidth={1.1} />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
