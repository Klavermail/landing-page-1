"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { guide, site } from "@/content/site";
import { Arrow, Check, Cross } from "./Icons";

/**
 * Lead-magnet pop-up.
 *
 * Shows once, after the visitor has read enough of the page to care, and then
 * not again for `remindAfterDays`. A pop-up that fires on load, or fires twice,
 * costs more goodwill than it earns.
 *
 * Everything it needs from Kit is a form — no sequence, no automation — so it
 * keeps working when the Creator trial lapses to the free plan.
 */

const SEEN = "km_guide_seen";
const DONE = "km_guide_subscribed";

/** localStorage throws in private mode and comes back empty after a clear. */
const read = (k: string): string | null => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* a pop-up that reappears is better than one that crashes the page */
  }
};

export default function GuidePopup() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const closer = useRef<HTMLButtonElement>(null);

  const dismiss = useCallback(() => {
    setOpen(false);
    write(SEEN, String(Date.now()));
  }, []);

  /* ── When to show ──────────────────────────────────────────────────── */
  useEffect(() => {
    if (!guide.enabled) return;
    if (read(DONE)) return;

    const seen = Number(read(SEEN) ?? 0);
    if (seen && Date.now() - seen < guide.remindAfterDays * 864e5) return;

    let fired = false;
    const show = () => {
      if (fired) return;
      fired = true;
      setOpen(true);
    };

    // Desktop: exit intent. Mobile has no cursor to leave, so depth stands in.
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0) show();
    };
    const onScroll = () => {
      const max = document.body.scrollHeight - window.innerHeight;
      if (max > 0 && (window.scrollY / max) * 100 >= guide.scrollPercent) show();
    };

    document.addEventListener("mouseout", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mouseout", onLeave);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  /* ── Escape, scroll lock, focus ────────────────────────────────────── */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // Focus the close button, not the input: grabbing the keyboard on mobile
    // the instant a pop-up appears is hostile.
    closer.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, dismiss]);

  if (!guide.enabled || !open) return null;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state === "sending") return;
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError("");

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          company: form.get("company"), // honeypot
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return setState("error");
      }
      write(DONE, "1");
      setState("done");
    } catch {
      setError("Couldn't reach us. Check your connection and try again.");
      setState("error");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-headline"
      className="fixed inset-0 z-[95] flex items-end justify-center bg-black/80 p-4 backdrop-blur-md sm:items-center sm:p-8"
      onClick={dismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="panel relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto p-7 sm:max-h-[calc(100dvh-4rem)] sm:p-9"
      >
        <button
          ref={closer}
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-line-strong text-mute transition-colors hover:border-lime/50 hover:text-lime"
        >
          <Cross className="h-3.5 w-3.5" />
        </button>

        {state === "done" ? (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-lime/30 bg-lime/[0.08]">
              <Check className="h-5 w-5 text-lime" />
            </span>
            <p className="font-display text-xl text-white">{guide.success}</p>
            <p className="max-w-xs text-[13.5px] leading-relaxed text-mute">
              If it isn&rsquo;t there in a minute, check promotions and spam &mdash; then
              email us at {site.email}.
            </p>
          </div>
        ) : (
          <>
            <span className="eyebrow">{guide.eyebrow}</span>
            <h2
              id="guide-headline"
              className="font-display mt-4 text-[clamp(1.45rem,3.2vw,1.85rem)] leading-[1.12] text-white"
            >
              {guide.headline}
            </h2>
            <p className="mt-4 text-[14.5px] leading-relaxed text-mute">{guide.sub}</p>

            <ul className="mt-5 flex flex-col gap-2.5">
              {guide.bullets.map((b) => (
                <li key={b} className="flex gap-2.5 text-[13.5px] leading-relaxed text-white/80">
                  <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-lime" />
                  {b}
                </li>
              ))}
            </ul>

            <form onSubmit={submit} className="mt-7 flex flex-col gap-3">
              {/* Honeypot — hidden from people, irresistible to bots */}
              <input
                type="text"
                name="company"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="absolute left-[-9999px] h-0 w-0 opacity-0"
              />
              <input
                ref={emailRef}
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder={guide.placeholder}
                aria-label="Your email address"
                className="w-full rounded-full border border-line-strong bg-panel-2 px-5 py-3.5 text-[14.5px] text-white placeholder:text-mute-2 focus:border-lime/50 focus:outline-none"
              />
              <button
                type="submit"
                disabled={state === "sending"}
                className="btn btn-primary w-full disabled:opacity-60"
              >
                {state === "sending" ? "Sending…" : guide.cta}
                {state !== "sending" && <Arrow className="h-4 w-4" />}
              </button>
            </form>

            {state === "error" && (
              <p role="alert" className="mt-3 text-[13px] text-white/75">
                {error}
              </p>
            )}

            <p className="mt-3.5 text-center text-[12px] text-mute-2">{guide.consent}</p>
          </>
        )}
      </div>
    </div>
  );
}
