"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const prior = document.activeElement as HTMLElement;
    el.showModal();
    return () => {
      el.close();
      prior?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className={wide ? "dialog photo-dialog" : "dialog"}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <button
        className="icon-btn modal-close"
        aria-label={"Close " + title}
        onClick={close}
      >
        <Icon name="close" />
      </button>
      {children}
    </dialog>
  );
}
export default function Contact({ close }: { close: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "success" | "error">(
    "idle",
  );
  const [problem, setProblem] = useState("");
  const sending = useRef(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    const data = new FormData(e.currentTarget);
    const endpoint =
      process.env.NEXT_PUBLIC_CONTACT_ENDPOINT ||
      (location.hostname === "localhost" || location.hostname === "127.0.0.1"
        ? location.protocol + "//" + location.hostname + ":5000/api/contacts"
        : "/api/contacts");

    sending.current = true;
    setState("sending");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name")).trim(),
          email: String(data.get("email")).trim(),
          message: String(data.get("message")).trim(),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await res.json();
      if (res.status !== 201 || result.success !== true) throw Error();
      setState("success");
    } catch {
      setState("error");
      setProblem(
        "We couldn’t confirm receipt. Your draft is still here. Please try again.",
      );
    } finally {
      sending.current = false;
    }
  }
  return (
    <Dialog title="Discuss your project" close={close}>
      <span className="eyebrow">
        <i />
        PROJECT ENQUIRY
      </span>
      <h2>
        {state === "success" ? "Enquiry received." : "Discuss your project."}
      </h2>
      {state === "success" ? (
        <>
          <p role="status">Thanks for getting in touch with Phew.</p>
          <button className="primary" onClick={close}>
            Back to the visit
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <label>
            Your name
            <input
              name="name"
              autoComplete="name"
              placeholder="Full name"
              required
              minLength={2}
              maxLength={100}
            />
          </label>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
            />
          </label>
          <label>
            Tell us about your project
            <textarea
              name="message"
              placeholder="What do you have in mind?"
              required
              minLength={3}
              maxLength={6000}
              rows={4}
            />
          </label>
          {state === "error" && <p role="alert">{problem}</p>}
          <button className="primary" disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Send enquiry"}
          </button>
          {process.env.NEXT_PUBLIC_BUSINESS_INBOX && (
            <a href={"mailto:" + process.env.NEXT_PUBLIC_BUSINESS_INBOX}>
              Email the studio directly
            </a>
          )}
        </form>
      )}
    </Dialog>
  );
}
