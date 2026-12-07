"use client";

import { useEffect, useState } from "react";

import { INTRO_SEEN_KEY as SEEN_KEY } from "./intro-script";

const WORD = "FITFORGE";

/**
 * Cinematic entrance, once per visit: a red light line sweeps across black, the wordmark rises out
 * of a blur, then the curtain splits open onto the hero. Pure CSS animation (globals.css, .ff-intro)
 * so it starts at first paint. Click or any key skips it. Never shown with "reduce motion".
 */
export function IntroCurtain() {
  const [state, setState] = useState<"playing" | "leaving" | "gone">("playing");

  useEffect(() => {
    const remember = () => {
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Private mode: it just plays again next time.
      }
    };
    remember();
    const finish = window.setTimeout(() => setState("gone"), 2300);
    const skip = () => setState((s) => (s === "playing" ? "leaving" : s));
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      window.clearTimeout(finish);
      window.removeEventListener("keydown", skip);
    };
  }, []);

  useEffect(() => {
    if (state !== "leaving") return;
    const t = window.setTimeout(() => setState("gone"), 350);
    return () => window.clearTimeout(t);
  }, [state]);

  if (state === "gone") return null;
  return (
    <div className={`ff-intro${state === "leaving" ? " ff-intro--leaving" : ""}`} aria-hidden onClick={() => setState("leaving")}>
      <div className="ff-intro__half ff-intro__half--top" />
      <div className="ff-intro__half ff-intro__half--bottom" />
      <div className="ff-intro__line" />
      <div className="ff-intro__word font-display">
        {WORD.split("").map((letter, i) => (
          <span key={i} style={{ animationDelay: `${0.35 + i * 0.06}s` }} className={i >= 3 ? "text-primary" : undefined}>
            {letter}
          </span>
        ))}
      </div>
    </div>
  );
}
