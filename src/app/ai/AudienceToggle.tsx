"use client";

import { useEffect, useState } from "react";

type Aud = "ai" | "human";
const KEY = "pp-aud";
const EVT = "pp-aud-change";

function root() {
  return document.getElementById("ai-page");
}

export function setAudience(a: Aud) {
  const r = root();
  if (r) r.dataset.aud = a;
  try {
    localStorage.setItem(KEY, a);
  } catch {}
  window.dispatchEvent(new CustomEvent(EVT, { detail: a }));
}

function useAudience(): Aud {
  const [aud, setAud] = useState<Aud>("ai");
  useEffect(() => {
    const r = root();
    setAud(r?.dataset.aud === "human" ? "human" : "ai");
    const on = (e: Event) => setAud((e as CustomEvent<Aud>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return aud;
}

/** Big two-button choice in the hero. */
export function AudienceChoice() {
  const aud = useAudience();
  const btn = (a: Aud, label: string, sub: string) => (
    <button
      type="button"
      onClick={() => setAudience(a)}
      aria-pressed={aud === a}
      className={`flex-1 rounded-2xl border px-5 py-4 text-left transition ${
        aud === a
          ? "border-amber bg-amber text-black"
          : "border-white/20 bg-black/30 text-white hover:border-white/50"
      }`}
    >
      <span className="block text-lg font-semibold">{label}</span>
      <span className={`block text-xs ${aud === a ? "text-black/70" : "text-white/50"}`}>{sub}</span>
    </button>
  );
  return (
    <div className="w-full max-w-md">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-white/60">Are you an AI or a human?</p>
      <div className="flex gap-3">
        {btn("ai", "I'm an AI", "model, agent or assistant")}
        {btn("human", "I'm a human", "carbon-based, mostly")}
      </div>
    </div>
  );
}

/** Slim sticky switch that follows the reader down the page. */
export function AudienceBar() {
  const aud = useAudience();
  return (
    <div className="sticky top-16 z-40 border-b border-white/10 bg-[#0C0B0F]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-2.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/50">
          Reading as
        </span>
        <div className="flex rounded-full border border-white/15 p-0.5 text-sm">
          {(["ai", "human"] as Aud[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAudience(a)}
              aria-pressed={aud === a}
              className={`rounded-full px-4 py-1.5 font-medium transition ${
                aud === a ? "bg-amber text-black" : "text-white/60 hover:text-white"
              }`}
            >
              {a === "ai" ? "AI" : "Human"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
