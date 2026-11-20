
import {
  BookOpen,
  Download,
  Layers3,
  GraduationCap,
  Target,
  Users,
  ShieldCheck,
  Sparkles
} from "lucide-react";

const features = [
  {
    icon: BookOpen,
    title: "Organized Notes",
    description:
      "Learning materials are arranged subject-wise and module-wise to make them easier to find."
  },
  {
    icon: Download,
    title: "Easy Download",
    description:
      "Students can access and download available study materials conveniently."
  },
  {
    icon: Layers3,
    title: "Centralized Access",
    description:
      "Academic resources are brought together in one portal instead of being scattered across different places."
  }
];

const benefits = [
  "Helps students prepare more efficiently",
  "Reduces time spent searching for notes",
  "Keeps learning resources organized",
  "Makes available materials easier to access"
];

export const AboutPage = () => {
  return (
    <div className="about-page">

      <section className="content-band about-intro">
        <span className="eyebrow">
          <Sparkles size={14} />
          ABOUT CAMPUSNOTES
        </span>

        <h1>
          Making academic resources
          <span> easier to access.</span>
        </h1>

        <p>
          CampusNotes is a centralized student notes portal designed
          to help engineering students access subject-wise and
          module-wise study materials in one place.
        </p>

        <p>
          Notes are uploaded and managed through the portal so
          students can find organized learning resources whenever
          they need them.
        </p>

        <div className="about-intro-highlight">
          <GraduationCap size={22} />
          <span>
            <strong>Built around student learning</strong>
            <small>Simple access. Organized resources. Focused study.</small>
          </span>
        </div>
      </section>

      <section className="content-band feature-band">
        <div className="about-section-heading">
          <span className="eyebrow">WHAT WE OFFER</span>
          <h2>Everything organized around learning</h2>
          <p>
            A straightforward academic resource experience for
            students and the campus community.
          </p>
        </div>

        <div className="feature-grid">
          {features.map(({ icon: Icon, title, description }) => (
            <article className="feature-card" key={title}>
              <span className="about-feature-icon">
                <Icon size={23} />
              </span>
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="why-band">
        <div className="why-heading">
          <span className="eyebrow">
            <Target size={14} />
            OUR PURPOSE
          </span>
          <h2>Why CampusNotes?</h2>
          <p>
            We want students to spend more time learning and less
            time looking for the resources they need.
          </p>
        </div>

        <div className="why-list">
          {benefits.map((benefit) => (
            <div className="why-list-item" key={benefit}>
              <ShieldCheck size={19} />
              <span>{benefit}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="about-community">
        <span className="about-community-icon">
          <Users size={24} />
        </span>
        <h2>One portal. A more organized campus.</h2>
        <p>
          CampusNotes brings students, teachers and academic
          resources together through a shared learning platform.
        </p>
      </section>

    </div>
  );
};
