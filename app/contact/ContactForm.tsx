"use client";

import { useState, type FormEvent } from "react";

const TOPICS = [
  "Plot Studio or diagrams",
  "AI sketch reading",
  "Survey and field tools",
  "Account or saved plots",
  "Other",
] as const;

type FormStatus = "idle" | "sending" | "sent" | "error";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<FormStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, topic, message }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message ?? "Your message could not be sent. Please try again.");
      setStatus("sent");
      setName("");
      setEmail("");
      setPhone("");
      setTopic(TOPICS[0]);
      setMessage("");
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "Your message could not be sent. Please try again.");
    }
  };

  if (status === "sent") {
    return (
      <div className="contact-success" role="status" aria-live="polite">
        <div className="contact-success-copy-wrap">
          <span className="contact-success-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="m6 12.5 4 4L18.5 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div>
            <p className="contact-success-label">Message sent</p>
            <h3 className="contact-success-title">Your message has been received.</h3>
            <p className="contact-success-description">Thank you for reaching out. We’ll get back to you within two days.</p>
          </div>
        </div>
        <button type="button" onClick={() => setStatus("idle")} className="button-secondary contact-success-button">
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="field-label mb-1.5 block uppercase">Your name</span>
          <input className="field-input" name="name" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" />
        </label>
        <label className="block">
          <span className="field-label mb-1.5 block uppercase">Email address</span>
          <input className="field-input" name="email" type="email" autoComplete="email" required maxLength={254} pattern="[^\s@]+@gmail\.com" title="Enter a valid Gmail address, such as name@gmail.com." value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@gmail.com" />
        </label>
        <label className="block">
          <span className="field-label mb-1.5 block uppercase">Mobile number</span>
          <input className="field-input" name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={30} pattern="(?:\+91[ .-]?)?[6-9](?:[ .-]?[0-9]){9}" title="Enter a valid 10-digit Indian mobile number, optionally with +91." value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" />
        </label>
      </div>

      <label className="block">
        <span className="field-label mb-1.5 block uppercase">What can we help with?</span>
        <select className="field-input" name="topic" value={topic} onChange={(event) => setTopic(event.target.value as (typeof TOPICS)[number])}>
          {TOPICS.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>

      <label className="block">
        <span className="field-label mb-1.5 block uppercase">Issue or message</span>
        <textarea className="field-input min-h-36 resize-y" name="message" required minLength={10} maxLength={4000} rows={6} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Describe what happened and what you need help with…" />
        <span className="mt-1 block text-right text-xs text-[var(--muted)]">{message.length}/4000</span>
      </label>

      {error && <p className="notice notice-danger text-sm" role="alert">{error}</p>}

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-5">
        <button type="submit" disabled={status === "sending"} className="button-primary min-h-11 px-5">
          {status === "sending" ? "Sending…" : "Send message →"}
        </button>
        <p className="m-0 text-xs text-[var(--muted)]">Your details will only be used to respond to this request.</p>
      </div>
    </form>
  );
}
