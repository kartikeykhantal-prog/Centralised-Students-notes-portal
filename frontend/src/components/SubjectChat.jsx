
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";

const welcomeMessage = {
  role: "assistant",
  content:
    "Hi! I'm your study assistant. I can explain difficult concepts, solve examples, create quizzes, and help you prepare for exams. What would you like to learn today?"
};

const suggestedPrompts = [
  "Explain the key concepts",
  "Give me a practice problem",
  "Create a revision plan"
];

const getSavedMessages = (storageKey) => {
  try {
    const savedMessages = JSON.parse(
      localStorage.getItem(storageKey) || "[]"
    );

    return Array.isArray(savedMessages) && savedMessages.length > 0
      ? savedMessages
      : [welcomeMessage];
  } catch {
    return [welcomeMessage];
  }
};

const createMemorySummary = (messages) =>
  messages
    .slice(-8)
    .map(
      (message) =>
        `${message.role}: ${String(message.content || "").slice(0, 160)}`
    )
    .join(" | ");

const formatChatContent = (content) =>
  String(content || "").replace(/\\?<br\s*\/?>/gi, " • ");

export const SubjectChat = ({ subject }) => {
  const storageKey = `subject-chat-${subject.id}`;
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const [messages, setMessages] = useState(() =>
    getSavedMessages(storageKey)
  );
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [isCreatingImage, setIsCreatingImage] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    localStorage.setItem(
      storageKey,
      JSON.stringify(messages.slice(-12))
    );
  }, [messages, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }, [messages, isSending]);

  const sendToAssistant = async (chatMessages) => {
    setIsSending(true);
    setError("");

    try {
      const recentMessages = chatMessages.slice(-12);
      const memorySummary = createMemorySummary(recentMessages);

      const response = await api.chat(
        subject.id,
        recentMessages,
        memorySummary
      );

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          role: "assistant",
          content: response.reply
        }
      ]);
    } catch (requestError) {
      setError(requestError.message || "Unable to get a response. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  const addUserMessage = (content) => {
    const updatedMessages = [
      ...messages,
      { role: "user", content }
    ];

    setMessages(updatedMessages);
    return updatedMessages;
  };

  const sendMessage = async (event) => {
    event.preventDefault();

    const messageText = draft.trim();

    if (!messageText || isSending || isCreatingImage) return;

    setDraft("");
    await sendToAssistant(addUserMessage(messageText));
  };

  const handleComposerKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const makeQuiz = async () => {
    if (isSending || isCreatingImage) return;

    const quizPrompt =
      `Create a 5-question quiz about ${subject.title}. ` +
      "Include four multiple-choice questions and one short-answer question. " +
      "Put the answer key and brief explanations after the questions.";

    await sendToAssistant(addUserMessage(quizPrompt));
  };

  const makeStudyImage = async () => {
    if (isSending || isCreatingImage) return;

    setIsCreatingImage(true);
    setError("");

    try {
      const imagePrompt =
        draft.trim() ||
        `a visual summary of the core concepts of ${subject.title}`;

      const response = await api.generateImage(
        subject.id,
        imagePrompt
      );

      setImage(response.image);
    } catch (requestError) {
      setError(requestError.message || "Unable to create the visual. Please try again.");
    } finally {
      setIsCreatingImage(false);
    }
  };

  const startNewChat = () => {
    setMessages([welcomeMessage]);
    setDraft("");
    setError("");
    setImage(null);
  };

  const isBusy = isSending || isCreatingImage;

  return (
    <section
      className="subject-chat"
      aria-labelledby="subject-chat-title"
    >
      <header className="subject-chat-heading">
        <div className="chat-title-group">
          <div className="chat-avatar" aria-hidden="true">
            ✦
          </div>

          <div className="chat-heading-copy">
            <div className="chat-title-line">
              <span className="chat-kicker">YOUR AI STUDY SPACE</span>
              <span className="chat-status">
                <i />
                Ready to help
              </span>
            </div>

            <h2 id="subject-chat-title">Study assistant</h2>
            <p className="chat-subtitle">
              Ask anything about {subject.title}
            </p>
          </div>
        </div>

        <button
          className="chat-reset"
          type="button"
          onClick={startNewChat}
          disabled={isBusy}
        >
          <span aria-hidden="true">＋</span>
          <span>New chat</span>
        </button>
      </header>

      <div className="chat-context-bar">
        <span className="chat-context-icon" aria-hidden="true">✧</span>
        <span>
          Learning mode <strong>{subject.title}</strong>
        </span>
        <span className="chat-context-secure">Subject-aware assistance</span>
      </div>

      <div className="chat-messages" aria-live="polite">
        {messages.map((message, index) => (
          <article
            className={`chat-message ${message.role}`}
            key={`${message.role}-${index}`}
          >
            <span
              className="chat-message-avatar"
              aria-hidden="true"
            >
              {message.role === "assistant" ? "✦" : "Y"}
            </span>

            <div className="chat-message-body">
              <span className="chat-message-author">
                {message.role === "assistant" ? "Study assistant" : "You"}
              </span>

              <div className="markdown-content">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {formatChatContent(message.content)}
                </ReactMarkdown>
              </div>
            </div>
          </article>
        ))}

        {isSending && (
          <article className="chat-message assistant">
            <span className="chat-message-avatar" aria-hidden="true">
              ✦
            </span>

            <div className="chat-message-body">
              <span className="chat-message-author">Study assistant</span>
              <div className="typing-indicator" aria-label="AI is typing">
                <span />
                <span />
                <span />
                <small>Thinking...</small>
              </div>
            </div>
          </article>
        )}

        <div ref={messagesEndRef} />
      </div>

      {image && (
        <figure className="chat-image-result">
          <img
            src={image}
            alt={`Generated study visual for ${subject.title}`}
          />

          <figcaption>
            <span>✦ Generated study visual</span>
            <button
              type="button"
              onClick={() => setImage(null)}
            >
              Dismiss
            </button>
          </figcaption>
        </figure>
      )}

      {messages.length === 1 && !isSending && (
        <div className="chat-suggestions" aria-label="Suggested prompts">
          <p className="chat-section-label">GET STARTED WITH</p>

          <div className="chat-suggestion-list">
            {suggestedPrompts.map((prompt, index) => (
              <button
                type="button"
                key={prompt}
                onClick={() => {
                  setDraft(prompt);
                  textareaRef.current?.focus();
                }}
              >
                <span className="suggestion-number">0{index + 1}</span>
                <span>{prompt}</span>
                <span className="suggestion-arrow" aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="chat-tools">
        <span className="chat-tools-label">STUDY TOOLS</span>

        <div className="chat-actions" aria-label="Study tools">
          <button
            type="button"
            onClick={makeQuiz}
            disabled={isBusy}
          >
            <span className="chat-tool-icon" aria-hidden="true">☷</span>
            <span>Generate quiz</span>
          </button>

          <button
            type="button"
            onClick={makeStudyImage}
            disabled={isBusy}
          >
            <span className="chat-tool-icon" aria-hidden="true">✧</span>
            <span>
              {isCreatingImage ? "Creating visual..." : "Create visual"}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <p className="chat-error" role="alert">
          <span aria-hidden="true">⚠</span>
          {error}
        </p>
      )}

      <form className="chat-form" onSubmit={sendMessage}>
        <div className="chat-input-wrap">
          <textarea
            ref={textareaRef}
            id="subject-question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleComposerKeyDown}
            placeholder={`Ask anything about ${subject.title}...`}
            maxLength={2000}
            rows={2}
            disabled={isBusy}
            aria-label="Ask your study assistant a question"
          />

          <div className="chat-composer-bottom">
            <span className="chat-input-hint">
              <kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for a new line
            </span>
            <span className="chat-character-count">
              {draft.length}/2000
            </span>
          </div>
        </div>

        <button
          className="chat-send"
          type="submit"
          aria-label="Send message"
          disabled={isBusy || !draft.trim()}
        >
          <span aria-hidden="true">↑</span>
        </button>
      </form>

      <p className="chat-footer-note">
        <span aria-hidden="true">✦</span>
        AI can make mistakes. Verify important answers with your study notes.
      </p>
    </section>
  );
};
