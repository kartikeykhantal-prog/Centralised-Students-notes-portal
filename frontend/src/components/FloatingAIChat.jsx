
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bot,
  X,
  Send,
  Mic,
  MicOff,
  Sparkles,
  MessageCircle,
  Minimize2
} from "lucide-react";

import { api } from "../api";
import "./FloatingAIChat.css";

const welcomeMessage = {
  role: "assistant",
  content:
    "Hi! I'm Campus Notes AI. Ask me anything about academics, programming, technology, careers, or general knowledge. How can I help?"
};

const dashboardPaths = [
  "/student-dashboard",
  "/teacher-dashboard",
  "/admin-dashboard"
];

export const FloatingAIChat = ({ user }) => {
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const isDashboard = dashboardPaths.includes(location.pathname);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  if (!user || !isDashboard) {
    return null;
  }

  const sendMessage = async (event) => {
    event.preventDefault();

    const text = draft.trim();

    if (!text || isSending) return;

    const updatedMessages = [
      ...messages,
      { role: "user", content: text }
    ].slice(-12);

    setMessages(updatedMessages);
    setDraft("");
    setError("");
    setIsSending(true);

    try {
      const response = await api.generalChat(updatedMessages);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: response.reply || "I couldn't generate a response."
        }
      ]);
    } catch (requestError) {
      setError(
        requestError.message || "Unable to connect to the AI assistant."
      );
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Voice input isn't supported in this browser. Please use Chrome or another supported browser."
      );
      return;
    }

    setError("");

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";

      if (transcript.trim()) {
        setDraft((current) =>
          current.trim()
            ? `${current.trim()} ${transcript.trim()}`
            : transcript.trim()
        );
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setError("Microphone permission was denied. Allow microphone access in your browser settings.");
      } else if (event.error !== "no-speech") {
        setError("Voice recognition stopped. Please try again.");
      }

      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setError("Unable to start voice recognition. Please try again.");
    }
  };

  const startNewChat = () => {
    recognitionRef.current?.stop();
    setMessages([welcomeMessage]);
    setDraft("");
    setError("");
    setIsListening(false);
  };

  return (
    <div className="floating-ai-root">
      {isOpen && (
        <section
          className="floating-ai-panel"
          aria-label="Campus Notes AI assistant"
        >
          <header className="floating-ai-header">
            <div className="floating-ai-brand">
              <div className="floating-ai-avatar">
                <Sparkles size={20} />
              </div>

              <div>
                <h3>Campus Notes AI</h3>
                <span>
                  <span className="floating-ai-status-dot" />
                  Online assistant
                </span>
              </div>
            </div>

            <div className="floating-ai-header-actions">
              <button
                type="button"
                onClick={startNewChat}
                title="Start a new chat"
                aria-label="Start a new chat"
              >
                <MessageCircle size={17} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize assistant"
                aria-label="Minimize assistant"
              >
                <Minimize2 size={17} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
              >
                <X size={19} />
              </button>
            </div>
          </header>

          <div className="floating-ai-messages">
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`floating-ai-message ${message.role}`}
              >
                {message.role === "assistant" && (
                  <div className="floating-ai-message-avatar">
                    <Bot size={15} />
                  </div>
                )}

                <div className="floating-ai-message-content">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {message.content}
                  </ReactMarkdown>
                </div>
              </div>
            ))}

            {isSending && (
              <div className="floating-ai-typing">
                <span />
                <span />
                <span />
                <small>Thinking...</small>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div className="floating-ai-error" role="alert">
              {error}
            </div>
          )}

          <form
            className="floating-ai-composer"
            onSubmit={sendMessage}
          >
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything..."
              rows={2}
              maxLength={2000}
              disabled={isSending}
              aria-label="Ask Campus Notes AI"
            />

            <div className="floating-ai-composer-actions">
              <button
                type="button"
                className={`floating-ai-mic ${isListening ? "listening" : ""}`}
                onClick={toggleVoiceInput}
                disabled={isSending}
                title={isListening ? "Stop listening" : "Speak your question"}
                aria-label={isListening ? "Stop voice input" : "Start voice input"}
              >
                {isListening ? (
                  <MicOff size={19} />
                ) : (
                  <Mic size={19} />
                )}
              </button>

              <button
                type="submit"
                className="floating-ai-send"
                disabled={!draft.trim() || isSending}
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            </div>

            <div className="floating-ai-hint">
              Enter to send · Shift + Enter for a new line
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`floating-ai-launcher ${isOpen ? "active" : ""}`}
        onClick={() => setIsOpen((current) => !current)}
        aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
        title="Ask Campus Notes AI"
      >
        {isOpen ? <X size={25} /> : <Sparkles size={25} />}

        {!isOpen && <span className="floating-ai-launcher-pulse" />}
      </button>
    </div>
  );
};
