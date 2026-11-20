
import { useState } from "react";
import {
  Mail,
  Phone,
  MapPin,
  Send,
  MessageCircle,
  Clock,
  ArrowUpRight
} from "lucide-react";

import { api } from "../api";
import { StatusMessage } from "../components/StatusMessage";

const initialForm = {
  name: "",
  email: "",
  subject: "",
  message: ""
};

export const ContactPage = () => {
  const [form, setForm] = useState(initialForm);
  const [state, setState] = useState({
    loading: false,
    error: "",
    message: ""
  });

  const submit = async (event) => {
    event.preventDefault();
    setState({ loading: true, error: "", message: "" });

    try {
      const response = await api.submitContact(form);
      setForm(initialForm);
      setState({
        loading: false,
        error: "",
        message: response.message
      });
    } catch (error) {
      setState({
        loading: false,
        error: error.message,
        message: ""
      });
    }
  };

  const update = (field) => (event) => {
    setForm({ ...form, [field]: event.target.value });
  };

  return (
    <div className="contact-page">

      <section className="content-band contact-intro">
        <span className="eyebrow">
          <MessageCircle size={14} />
          GET IN TOUCH
        </span>

        <h1>
          We're here to
          <span> help you.</span>
        </h1>

        <p>
          Have a question, need help accessing notes, or want to
          request study materials? Send a message to the CampusNotes
          team.
        </p>
      </section>

      <section className="contact-main">

        <div className="contact-details">
          <span className="eyebrow">CONTACT INFORMATION</span>
          <h2>Let's start a conversation.</h2>
          <p>
            Reach out using any of the contact details below, or
            send us a message through the form.
          </p>

          <a
            className="contact-detail-card"
            href="mailto:nandeeshmn570@gmail.com"
          >
            <span className="contact-detail-icon">
              <Mail size={20} />
            </span>
            <span>
              <small>Email us</small>
              <strong>nandeeshmn570@gmail.com</strong>
            </span>
            <ArrowUpRight size={17} />
          </a>

          <a
            className="contact-detail-card"
            href="tel:9036481898"
          >
            <span className="contact-detail-icon">
              <Phone size={20} />
            </span>
            <span>
              <small>Call us</small>
              <strong>+91 9036481898</strong>
            </span>
            <ArrowUpRight size={17} />
          </a>

          <a
            className="contact-detail-card"
            href="https://www.google.com/maps/search/?api=1&query=Bengaluru%2C%20Karnataka"
            target="_blank"
            rel="noreferrer"
          >
            <span className="contact-detail-icon">
              <MapPin size={20} />
            </span>
            <span>
              <small>Location</small>
              <strong>Bengaluru, Karnataka</strong>
            </span>
            <ArrowUpRight size={17} />
          </a>

          <div className="contact-response-note">
            <Clock size={18} />
            <span>
              <strong>We're happy to hear from you.</strong>
              <small>Send us your question and we'll get back to you.</small>
            </span>
          </div>
        </div>

        <div className="contact-form-band">
          <form className="contact-form-react" onSubmit={submit}>
            <div className="contact-form-heading">
              <span className="contact-form-icon">
                <Send size={20} />
              </span>
              <div>
                <span className="eyebrow">YOUR MESSAGE</span>
                <h2>Send us a message</h2>
              </div>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-name">Your name</label>
              <input
                id="contact-name"
                value={form.name}
                onChange={update("name")}
                placeholder="Enter your name"
                autoComplete="name"
                required
              />
            </div>

            <div className="contact-field">
              <label htmlFor="contact-email">Email address</label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={update("email")}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="contact-field">
              <label htmlFor="contact-subject">Subject</label>
              <input
                id="contact-subject"
                value={form.subject}
                onChange={update("subject")}
                placeholder="What can we help you with?"
                required
              />
            </div>

            <div className="contact-field">
              <label htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                value={form.message}
                onChange={update("message")}
                placeholder="Write your message here..."
                rows={5}
                required
              />
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={state.loading}
            >
              {state.loading ? "Sending..." : "Send message"}
              {!state.loading && <Send size={17} />}
            </button>

            <StatusMessage
              error={state.error}
              message={state.message}
            />
          </form>
        </div>

      </section>
    </div>
  );
};
