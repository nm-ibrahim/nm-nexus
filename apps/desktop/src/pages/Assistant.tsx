import { useEffect, useRef, useState } from "react";

import type { AIMessage, AIProvider } from "@nm-nexus/core";

import { aiProviderService } from "../services/aiProviderService";
import { settingsService } from "../services/settingsService";

function Assistant() {
  const [testMessage, setTestMessage] = useState("");
  const [preferredProviderId, setPreferredProviderId] = useState<string | null>(
    null,
  );
  const [conversation, setConversation] = useState<AIMessage[]>([]);

  const [providers, setProviders] = useState<AIProvider[]>([]);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [retryAvailable, setRetryAvailable] = useState(false);
  const [retryReason, setRetryReason] = useState<"cancelled" | "failed" | null>(
    null,
  );
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(
    null,
  );
  const [error, setError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [copiedMessageIndex, setCopiedMessageIndex] = useState<number | null>(
    null,
  );
  const [speakingMessageIndex, setSpeakingMessageIndex] = useState<
    number | null
  >(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAssistantData() {
      try {
        setLoading(true);
        setError("");

        const [availableProviders, savedProviderId] = await Promise.all([
          Promise.resolve(aiProviderService.getProviders()),
          settingsService.getPreferredAIProvider(),
        ]);

        if (cancelled) return;

        setProviders(availableProviders);
        setPreferredProviderId(savedProviderId);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load assistant data.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAssistantData();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [conversation, sending]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      textareaRef.current?.focus();
    }
  }, [loading]);

  const handleEditMessage = (index: number) => {
    if (sending) return;

    const message = conversation[index];

    if (message.role !== "user") return;

    setTestMessage(message.content);
    setEditingMessageIndex(index);
    setError("");

    requestAnimationFrame(() => {
      document.querySelector(".chat-composer")?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });

      textareaRef.current?.focus();
    });
  };

  const handleCancelEdit = () => {
    setEditingMessageIndex(null);
    setTestMessage("");

    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleCopyMessage = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content);

      setCopiedMessageIndex(index);

      window.setTimeout(() => {
        setCopiedMessageIndex((current) =>
          current === index ? null : current,
        );
      }, 1800);
    } catch {
      setError("Unable to copy message to clipboard.");
    }
  };

  const handleShareMessage = async (content: string) => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "NM Nexus message",
          text: content,
        });
      } else {
        await navigator.clipboard.writeText(content);
        setError("Sharing isn't available. Message copied instead.");
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      setError("Unable to share this message.");
    }
  };

  const handleReadAloud = (content: string, index: number) => {
    if (!("speechSynthesis" in window)) {
      setError("Read aloud is not supported on this device.");
      return;
    }

    if (speakingMessageIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingMessageIndex(null);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(content);

    utterance.onend = () => {
      setSpeakingMessageIndex(null);
    };

    utterance.onerror = () => {
      setSpeakingMessageIndex(null);
      setError("Unable to read this response aloud.");
    };

    setSpeakingMessageIndex(index);
    window.speechSynthesis.speak(utterance);
  };

  const handleSendMessage = async (retry = false) => {
    const message = testMessage.trim();

    if ((!retry && !message) || sending) return;
    if (!preferredProviderId) {
      setError("Choose a preferred AI provider in AI Provider Manager first.");
      return;
    }

    const selectedProvider = providers.find(
      (provider) =>
        provider.id === preferredProviderId && provider.status === "connected",
    );

    if (!selectedProvider) {
      setError(
        "Your preferred AI provider is unavailable. Check your AI Provider Manager settings.",
      );
      return;
    }

    const updatedConversation: AIMessage[] = retry
      ? conversation
      : editingMessageIndex !== null
        ? [
            ...conversation.slice(0, editingMessageIndex),
            { role: "user", content: message },
          ]
        : [...conversation, { role: "user", content: message }];

    if (!retry) {
      setConversation(updatedConversation);
      setTestMessage("");
      setEditingMessageIndex(null);

      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    }

    setRetryAvailable(false);
    setRetryReason(null);
    setSending(true);
    setError("");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await aiProviderService.generateResponse(
        selectedProvider.id,
        {
          messages: updatedConversation,
          signal: controller.signal,
        },
      );

      setConversation((previous) => [
        ...previous,
        { role: "assistant", content: response.content },
      ]);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setRetryAvailable(true);
        setRetryReason("cancelled");
        return;
      }

      setRetryAvailable(true);
      setRetryReason("failed");

      setError(
        err instanceof Error ? err.message : "Unable to generate a response.",
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      setSending(false);
    }
  };

  const handleCancelGeneration = () => {
    abortControllerRef.current?.abort();
  };

  return (
    <div className="page assistant-page">
      {error && (
        <div className="nexus-alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="ai-testing-section">
        <div className="chat-header">
          <div>
            <h2>General Conversation</h2>
            <p>Ask questions, explore ideas, and get help with anything.</p>
          </div>

          <span
            className={`chat-status ${
              loading ? "is-loading" : sending ? "is-generating" : "is-ready"
            }`}
          >
            <span className="status-indicator" />
            {loading
              ? "Loading..."
              : sending
                ? "Generating response..."
                : "Ready"}
          </span>
        </div>

        <div className="ai-testing-form">
          <div className="chat-messages">
            {conversation.length === 0 ? (
              <div className="chat-empty-state">
                <div className="chat-empty-icon">
                  <span>✦</span>
                </div>

                <h3>What would you like to explore today?</h3>

                <p>
                  Ask questions, learn something new, explore ideas, solve
                  problems, or get help with your goals.
                </p>
              </div>
            ) : (
              <div className="conversation-messages">
                {conversation.map(
                  (message, index) =>
                    editingMessageIndex !== index && (
                      <div
                        className={`conversation-message ${message.role}`}
                        key={`${index}-${message.role}`}
                        tabIndex={0}
                      >
                        <span>
                          {message.role === "user" ? "You" : "NM Nexus"}
                        </span>

                        <p>{message.content}</p>

                        {/* User message actions */}
                        {message.role === "user" && (
                          <div className="message-actions">
                            {/* Copy */}
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyMessage(message.content, index)
                              }
                              aria-label={
                                copiedMessageIndex === index
                                  ? "Message copied"
                                  : "Copy message"
                              }
                              data-tooltip={
                                copiedMessageIndex === index
                                  ? "Copied"
                                  : "Copy message"
                              }
                            >
                              {copiedMessageIndex === index ? (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="m5 12 4 4L19 6" />
                                </svg>
                              ) : (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <rect
                                    x="8"
                                    y="8"
                                    width="12"
                                    height="12"
                                    rx="2"
                                  />
                                  <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
                                </svg>
                              )}
                            </button>

                            {/* Share prompt */}
                            <button
                              type="button"
                              onClick={() =>
                                void handleShareMessage(message.content)
                              }
                              aria-label="Share prompt"
                              data-tooltip="Share prompt"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <circle cx="18" cy="5" r="3" />
                                <circle cx="6" cy="12" r="3" />
                                <circle cx="18" cy="19" r="3" />
                                <path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4" />
                              </svg>
                            </button>

                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => handleEditMessage(index)}
                              disabled={sending}
                              aria-label="Edit message"
                              data-tooltip="Edit message"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="m16 4 4 4L8 20H4v-4L16 4Z" />
                                <path d="m14 6 4 4" />
                              </svg>
                            </button>
                          </div>
                        )}

                        {/* Assistant message actions */}
                        {message.role === "assistant" && (
                          <div className="message-actions assistant-message-actions">
                            {/* Copy */}
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyMessage(message.content, index)
                              }
                              aria-label={
                                copiedMessageIndex === index
                                  ? "Response copied"
                                  : "Copy response"
                              }
                              data-tooltip={
                                copiedMessageIndex === index
                                  ? "Copied"
                                  : "Copy response"
                              }
                            >
                              {copiedMessageIndex === index ? (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="m5 12 4 4L19 6" />
                                </svg>
                              ) : (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <rect
                                    x="8"
                                    y="8"
                                    width="12"
                                    height="12"
                                    rx="2"
                                  />
                                  <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
                                </svg>
                              )}
                            </button>

                            {/* Read aloud */}
                            <button
                              type="button"
                              onClick={() =>
                                handleReadAloud(message.content, index)
                              }
                              aria-label={
                                speakingMessageIndex === index
                                  ? "Stop reading"
                                  : "Read aloud"
                              }
                              data-tooltip={
                                speakingMessageIndex === index
                                  ? "Stop reading"
                                  : "Read aloud"
                              }
                            >
                              {speakingMessageIndex === index ? (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <rect
                                    x="6"
                                    y="6"
                                    width="12"
                                    height="12"
                                    rx="2"
                                  />
                                </svg>
                              ) : (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                                  <path d="M19 5a10 10 0 0 1 0 14" />
                                </svg>
                              )}
                            </button>

                            {/* Share */}
                            <button
                              type="button"
                              onClick={() =>
                                void handleShareMessage(message.content)
                              }
                              aria-label="Share response"
                              data-tooltip="Share response"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <circle cx="18" cy="5" r="3" />
                                <circle cx="6" cy="12" r="3" />
                                <circle cx="18" cy="19" r="3" />
                                <path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4" />
                              </svg>
                            </button>
                          </div>
                        )}
                      </div>
                    ),
                )}

                {retryAvailable && (
                  <div className="generation-stopped">
                    <p>
                      {retryReason === "cancelled"
                        ? "Response generation was stopped."
                        : "The response couldn't be generated."}
                    </p>

                    <button
                      type="button"
                      onClick={() => void handleSendMessage(true)}
                    >
                      Retry
                    </button>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          <div className="chat-composer">
            {editingMessageIndex !== null && (
              <div className="editing-message-banner">
                <div className="editing-message-info">
                  <strong>Editing message</strong>
                  <span>Make changes to your prompt before saving.</span>
                </div>

                <button
                  type="button"
                  onClick={handleCancelEdit}
                  title="Cancel editing"
                  aria-label="Cancel editing"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m18 6-12 12M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}
            <div className="chat-input-wrapper">
              <textarea
                ref={textareaRef}
                placeholder={
                  editingMessageIndex !== null
                    ? "Edit your message..."
                    : "Message NM Nexus..."
                }
                rows={1}
                value={testMessage}
                onChange={(event) => setTestMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();

                    if (testMessage.trim() && !sending) {
                      void handleSendMessage();
                    }
                  }
                }}
                disabled={loading}
              />

              <button
                type="button"
                className={`chat-send-button ${
                  sending
                    ? "is-generating"
                    : testMessage.trim()
                      ? "has-message"
                      : "is-empty"
                } ${editingMessageIndex !== null ? "is-editing" : ""}`}
                onClick={
                  sending
                    ? handleCancelGeneration
                    : () => void handleSendMessage()
                }
                disabled={loading || (!sending && !testMessage.trim())}
                aria-label={
                  sending
                    ? "Stop generating"
                    : editingMessageIndex !== null
                      ? "Save changes"
                      : testMessage.trim()
                        ? "Send message"
                        : "Enter a message to enable sending"
                }
                title={
                  sending
                    ? "Stop generating"
                    : editingMessageIndex !== null
                      ? "Save changes"
                      : testMessage.trim()
                        ? "Send message"
                        : "Enter a message to enable sending"
                }
              >
                {sending ? (
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                ) : editingMessageIndex !== null ? (
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                ) : (
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {testMessage.trim() ? (
                      <path d="M12 19V5m-7 7 7-7 7 7" />
                    ) : (
                      <path d="M12 5v14m7-7-7 7-7-7" />
                    )}
                  </svg>
                )}
              </button>
            </div>

            <p className="chat-footer-note">
              NM Nexus AI can make mistakes. Verify important information.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Assistant;
