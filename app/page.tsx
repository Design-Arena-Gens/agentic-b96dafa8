"use client";

import { FormEvent, useState } from "react";
import { useVoiceAssistant } from "../lib/useVoiceAssistant";

type StatusChipProps = {
  label: string;
  tone: "idle" | "active" | "warn";
};

function StatusChip({ label, tone }: StatusChipProps) {
  const background =
    tone === "active"
      ? "rgba(56, 189, 248, 0.18)"
      : tone === "warn"
        ? "rgba(251, 113, 133, 0.18)"
        : "rgba(148, 163, 184, 0.12)";
  const border =
    tone === "active"
      ? "1px solid rgba(56, 189, 248, 0.4)"
      : tone === "warn"
        ? "1px solid rgba(251, 113, 133, 0.4)"
        : "1px solid rgba(148, 163, 184, 0.25)";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.3rem 0.65rem",
        borderRadius: "999px",
        fontSize: "0.75rem",
        letterSpacing: "0.02em",
        textTransform: "uppercase",
        background,
        border,
      }}
    >
      {label}
    </span>
  );
}

export default function Home() {
  const {
    messages,
    transcript,
    listening,
    speaking,
    recognitionSupported,
    startListening,
    stopListening,
    sendMessage,
    reset,
  } = useVoiceAssistant();
  const [draft, setDraft] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim() || transcript.trim();
    if (!content) return;
    sendMessage(content);
    setDraft("");
  };

  const handleMicClick = () => {
    if (!recognitionSupported) return;
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "stretch",
        padding: "3rem 1.5rem",
      }}
    >
      <div
        style={{
          width: "min(960px, 100%)",
          background: "rgba(15, 23, 42, 0.7)",
          borderRadius: "28px",
          border: "1px solid rgba(148, 163, 184, 0.2)",
          backdropFilter: "blur(16px)",
          display: "flex",
          flexDirection: "column",
          padding: "2.5rem",
          gap: "2rem",
          boxShadow: "0 20px 80px rgba(15, 23, 42, 0.6)",
        }}
      >
        <header style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h1
              style={{
                margin: 0,
                fontSize: "2.4rem",
                letterSpacing: "-0.03em",
                fontWeight: 600,
              }}
            >
              Clearline
            </h1>
            <StatusChip label={speaking ? "Responding" : listening ? "Listening" : "Ready"} tone={speaking ? "active" : listening ? "active" : "idle"} />
          </div>
          <p
            style={{
              margin: 0,
              color: "var(--muted)",
              maxWidth: "40ch",
              fontSize: "1rem",
              lineHeight: 1.6,
            }}
          >
            Speak freely. I stay calm, track your thinking, and guide you toward a clear next step.
          </p>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {!recognitionSupported && (
              <StatusChip label="Mic unavailable" tone="warn" />
            )}
            {transcript && !listening && (
              <StatusChip label="Voice captured" tone="active" />
            )}
          </div>
        </header>

        <section
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1.2rem",
            background: "linear-gradient(135deg, rgba(56, 189, 248, 0.08), rgba(148, 163, 184, 0.06))",
            borderRadius: "20px",
            padding: "1.8rem",
            border: "1px solid rgba(56, 189, 248, 0.12)",
            maxHeight: "45vh",
            overflowY: "auto",
          }}
        >
          {messages.map((message, index) => {
            const isAssistant = message.role === "assistant";
            return (
              <div
                key={`${message.timestamp}-${index}`}
                style={{
                  alignSelf: isAssistant ? "flex-start" : "flex-end",
                  maxWidth: "80%",
                  padding: "1rem 1.25rem",
                  borderRadius: isAssistant ? "18px 18px 18px 6px" : "18px 18px 6px 18px",
                  background: isAssistant ? "rgba(15, 118, 110, 0.22)" : "rgba(56, 189, 248, 0.18)",
                  border: isAssistant
                    ? "1px solid rgba(45, 212, 191, 0.35)"
                    : "1px solid rgba(56, 189, 248, 0.35)",
                  color: "var(--text)",
                  boxShadow: "0 12px 35px rgba(15, 23, 42, 0.35)",
                  lineHeight: 1.55,
                  fontSize: "1rem",
                  letterSpacing: "0.01em",
                  whiteSpace: "pre-wrap",
                }}
              >
                {message.content}
              </div>
            );
          })}
        </section>

        <form
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "1rem",
              background: "rgba(15, 23, 42, 0.6)",
              borderRadius: "16px",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              padding: "0.75rem 1rem",
            }}
          >
            <button
              type="button"
              onClick={handleMicClick}
              disabled={!recognitionSupported}
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                border: "none",
                cursor: recognitionSupported ? "pointer" : "not-allowed",
                background: listening ? "rgba(56, 189, 248, 0.28)" : "rgba(56, 189, 248, 0.12)",
                color: "var(--text)",
                display: "grid",
                placeItems: "center",
                fontSize: "1.1rem",
                boxShadow: listening
                  ? "0 0 0 2px rgba(56, 189, 248, 0.25), 0 12px 30px rgba(56, 189, 248, 0.2)"
                  : "none",
                transition: "background 0.2s ease, box-shadow 0.2s ease",
              }}
            >
              {listening ? "⏹" : "🎙"}
            </button>

            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                listening
                  ? "...listening"
                  : transcript
                    ? transcript
                    : "Tell me what's on your mind"
              }
              rows={2}
              style={{
                flex: 1,
                resize: "none",
                border: "none",
                outline: "none",
                background: "transparent",
                color: "var(--text)",
                fontSize: "1rem",
                lineHeight: 1.5,
              }}
            />

            <button
              type="submit"
              style={{
                padding: "0.8rem 1.6rem",
                borderRadius: "12px",
                border: "none",
                background: "linear-gradient(135deg, rgba(56, 189, 248, 0.9), rgba(14, 165, 233, 0.9))",
                color: "var(--background)",
                fontWeight: 600,
                cursor: "pointer",
                letterSpacing: "0.03em",
              }}
            >
              Send
            </button>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
            <small style={{ color: "var(--muted)", letterSpacing: "0.01em" }}>
              I'll keep answers warm and direct. Let me know if you'd like more or less detail.
            </small>
            <button
              type="button"
              onClick={reset}
              style={{
                background: "rgba(148, 163, 184, 0.15)",
                color: "var(--muted)",
                border: "1px solid rgba(148, 163, 184, 0.35)",
                borderRadius: "12px",
                padding: "0.65rem 1.2rem",
                cursor: "pointer",
              }}
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
