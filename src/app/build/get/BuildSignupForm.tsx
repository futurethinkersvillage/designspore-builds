"use client";

import { useState } from "react";
import { CheckCircle } from "@phosphor-icons/react";

const ROLES = [
  "Maker or 3D artist",
  "Festival or event crew",
  "Village builder or architect",
  "Sponsor or donor",
  "Something else",
];

const field =
  "w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3.5 text-base text-white placeholder:text-white/35 outline-none transition focus:border-amber focus:bg-white/[0.06]";

export function BuildSignupForm() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/build-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, consent: data.consent === "on" }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Something went wrong");
      }
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-amber/40 bg-amber/[0.07] p-8">
        <CheckCircle size={40} weight="fill" className="text-amber" />
        <h2 className="mt-4 text-2xl font-semibold">You&apos;re on the list.</h2>
        <p className="mt-3 leading-relaxed text-white/70">
          We&apos;ve sent you a confirmation email. When the map is ready you&apos;ll
          get the one-line setup for Claude and a quick-start guide, and you&apos;ll
          hear first when competitions open.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="name" className="mb-2 block text-sm font-medium text-white/80">Name</label>
        <input id="name" name="name" required autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="email" className="mb-2 block text-sm font-medium text-white/80">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={field} />
      </div>
      <div>
        <label htmlFor="role" className="mb-2 block text-sm font-medium text-white/80">I&apos;m mostly a…</label>
        <select
          id="role"
          name="role"
          required
          defaultValue=""
          className={`${field} appearance-none [&>option]:bg-[#1A1720] [&>option]:text-white`}
        >
          <option value="" disabled>Choose one</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="country" className="mb-2 block text-sm font-medium text-white/80">Country</label>
        <input id="country" name="country" autoComplete="country-name" className={field} />
      </div>
      <div>
        <label htmlFor="idea" className="mb-2 block text-sm font-medium text-white/80">
          Your first idea <span className="font-normal text-white/40">(optional, one line)</span>
        </label>
        <input id="idea" name="idea" maxLength={280} className={field} placeholder="A light maze in the backcountry…" />
      </div>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-white/65">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-[#EA824E]" />
        Email me the setup instructions, updates about the map and competition news. I can unsubscribe any time.
      </label>
      {state === "error" && <p className="text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={state === "sending"}
        className="w-full rounded-full bg-amber px-8 py-4 text-base font-semibold text-black transition hover:brightness-110 disabled:opacity-60"
      >
        {state === "sending" ? "Signing you up…" : "Get the map"}
      </button>
    </form>
  );
}
