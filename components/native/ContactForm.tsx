"use client";

// The contact form: the site's own capability (contact-message), posted to the
// site's own Worker endpoint, which stores the message in D1.
import { useState } from "react";
import { capabilityById } from "@/lib/capabilities";
import type { UiStrings } from "@/lib/ui-strings";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactForm({ strings: t }: { strings: UiStrings }) {
  const [status, setStatus] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: "" });
  const [sending, setSending] = useState(false);
  const contract = capabilityById("contact-message");

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message || !EMAIL_RE.test(email)) {
      setStatus({ ok: false, text: t.contactInvalid });
      return;
    }
    // The message is stored by this site's own Worker (D1). No client capability
    // runner runs here: the fields go up exactly as the visitor typed them.
    const payload: Record<string, string> = {
      email,
      message,
      path: typeof window === "undefined" ? "/" : window.location.pathname,
    };
    setSending(true);
    setStatus({ ok: null, text: t.contactSending });
    try {
      const answer = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
        body: JSON.stringify(payload),
      });
      if (!answer.ok) throw new Error(String(answer.status));
      setStatus({ ok: true, text: t.contactSent });
      form.reset();
    } catch {
      setStatus({ ok: false, text: t.contactError });
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      data-shipsite-contact
      data-capability={contract?.id}
      data-operation={contract?.operation}
      className="psl-form"
      onSubmit={onSubmit}
      noValidate
    >
      <div className="psl-form-field">
        <label htmlFor="contact-email">{t.contactEmailLabel}</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="psl-form-field">
        <label htmlFor="contact-message">{t.contactMessageLabel}</label>
        <textarea id="contact-message" name="message" rows={6} required maxLength={5000} />
      </div>
      <button className="ss-primary" type="submit" aria-busy={sending || undefined}>
        {sending ? t.contactSending : t.contactSend}
      </button>
      <p className="psl-status" data-shipsite-status role="status" aria-live="polite" data-ok={status.ok === null ? undefined : String(status.ok)}>
        {status.text}
      </p>
    </form>
  );
}

export default ContactForm;
