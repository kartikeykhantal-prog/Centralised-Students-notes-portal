
import { useState } from "react";
import {
  Mail,
  MapPin,
  Phone,
  Send,
  ArrowUpRight,
  MessageCircle,
  Sparkles,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { api } from "../api";
import { StatusMessage } from "../components/StatusMessage";

const initialForm = {
  name: "",
  email: "",
  subject: "",
  message: "",
};

export const ContactPage = () => {
  const [form, setForm] = useState(initialForm);
  const [state, setState] = useState({
    loading: false,
    error: "",
    message: "",
  });

  const update = (field) => (event) => {
    setForm((previous) => ({
      ...previous,
      [field]: event.target.value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();

    setState({
      loading: true,
      error: "",
      message: "",
    });

    try {
      const response = await api.submitContact(form);

      setForm(initialForm);
      setState({
        loading: false,
        error: "",
        message: response.message || "Your message has been sent successfully!",
      });
    } catch (error) {
      setState({
        loading: false,
        error: error.message || "Unable to send your message. Please try again.",
        message: "",
      });
    }
  };

  return (
    <main className="contact-page contact-modern">
      <section className="contact-hero">
        <div className="contact-hero-glow contact-hero-glow-one" />
        <div className="contact-hero-glow contact-hero-glow-two" />

        <div className="contact-hero-inner">
          <div className="contact-hero-copy">
            <span className="contact-eyebrow">
              <Sparkles size={15} />
              WE'RE HERE TO HELP
            </span>

            <h1>
              Let's make your
              <span> learning journey </span>
              better.
            </h1>

            <p>
              Have a question, need help accessing notes, or want to suggest
              something? We'd love to hear from you.
            </p>

            <div className="contact-hero-points">
              <span>
                <ShieldCheck size={17} />
                Student-first support
              </span>
              <span>
                <Clock size={17} />
                We're happy to help
              </span>
            </div>
          </div>

          <div className="contact-hero-art" aria-hidden="true">
            <div className="contact-art-orbit orbit-one" />
            <div className="contact-art-orbit orbit-two" />
            <div className="contact-art-card">
              <div className="contact-art-icon">
                <MessageCircle size={34} />
              </div>
              <span className="contact-art-label">CAMPUSNOTES SUPPORT</span>
              <strong>Every question matters.</strong>
              <p>Let's find the right solution together.</p>
              <div className="contact-art-dots">
                <i />
                <i />
                <i />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="contact-main">
        <div className="contact-section-heading">
          <span className="contact-section-label">GET IN TOUCH</span>
          <h2>How can we help you?</h2>
          <p>
            Choose the easiest way to reach us or send us a message below.
          </p>
        </div>

        <div className="contact-layout">
          <div className="contact-side">
            <article className="contact-detail-card">
              <div className="contact-detail-icon">
                <Mail size={21} />
              </div>
              <div>
                <span>Email us</span>
                <a href="mailto:kartikeykhantal@gmail.com">
                  kartikeykhantal@gmail.com
                  <ArrowUpRight size={15} />
                </a>
                <p>For questions, feedback and support.</p>
              </div>
            </article>

            <article className="contact-detail-card">
              <div className="contact-detail-icon">
                <Phone size={21} />
              </div>
              <div>
                <span>Call us</span>
                <a href="tel:+916307560477">
                  +91 6307560477
                  <ArrowUpRight size={15} />
                </a>
                <p>Reach out whenever you need assistance.</p>
              </div>
            </article>

            <article className="contact-detail-card">
              <div className="contact-detail-icon">
                <MapPin size={21} />
              </div>
              <div>
                <span>Our location</span>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Bengaluru%2C%20Karnataka"
                  target="_blank"
                  rel="noreferrer"
                >
                  Bengaluru, Karnataka
                  <ArrowUpRight size={15} />
                </a>
                <p>Connecting students through better learning.</p>
              </div>
            </article>

            <div className="contact-help-card">
              <div className="contact-help-icon">
                <Sparkles size={20} />
              </div>
              <h3>Have an idea?</h3>
              <p>
                Your feedback helps us make CampusNotes more useful for
                students. Share your suggestions with us!
              </p>
            </div>
          </div>

          <form className="contact-form-modern" onSubmit={submit}>
            <div className="contact-form-heading">
              <span className="contact-section-label">SEND A MESSAGE</span>
              <h2>Tell us what's on your mind.</h2>
              <p>Fill in the details and we'll receive your message.</p>
            </div>

            <div className="contact-fields-grid">
              <label className="contact-field">
                <span>Your name</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={update("name")}
                  placeholder="Enter your name"
                  autoComplete="name"
                  required
                />
              </label>

              <label className="contact-field">
                <span>Email address</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={update("email")}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </label>
            </div>

            <label className="contact-field">
              <span>Subject</span>
              <input
                type="text"
                value={form.subject}
                onChange={update("subject")}
                placeholder="What would you like to discuss?"
                required
              />
            </label>

            <label className="contact-field">
              <span>Your message</span>
              <textarea
                value={form.message}
                onChange={update("message")}
                placeholder="Write your message here..."
                rows={6}
                required
              />
            </label>

            <button
              className="contact-submit-button"
              type="submit"
              disabled={state.loading}
            >
              {state.loading ? (
                "Sending your message..."
              ) : (
                <>
                  Send message
                  <Send size={17} />
                </>
              )}
            </button>

            <StatusMessage
              error={state.error}
              message={state.message}
            />

            <p className="contact-form-note">
              <ShieldCheck size={15} />
              Your information is used to respond to your enquiry.
            </p>
          </form>
        </div>
      </section>
    </main>
  );
};
