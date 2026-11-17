"use client";

import { useState } from "react";
import { BRAND } from "./brand";

// Copy follows the PRD's reminder templates ("New statement" moment).
// Pidgin must be reviewed by native speakers before launch.
const TONES = {
  Friendly: `Hi Tobi 👋 Dami settled up your "Suya Friday" tab. Your share is ₦2,000. See the details and pay here:`,
  Neutral: `Hi Tobi, your "Suya Friday" statement from Dami is ready. Amount due: ₦2,000. Details:`,
  Firm: `Tobi, you owe Dami ₦2,000 for "Suya Friday". Please pay by Friday:`,
  Pidgin: `Hello Tobi 😄 Dami don settle the "Suya Friday" tab. Your own na ₦2,000. Check am and pay here:`,
} as const;

type Tone = keyof typeof TONES;

export function ToneReminder() {
  const [tone, setTone] = useState<Tone>("Friendly");

  return (
    <div className="w-full rounded-[22px] bg-paper p-4 shadow-[0_30px_60px_-30px_rgba(15,36,24,0.45),0_2px_6px_-2px_rgba(15,36,24,0.08)] ring-1 ring-ink/5">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-full bg-ink font-display text-[15px] font-extrabold text-paper">
          {BRAND.wordmark[0]}
        </span>
        <div className="min-w-0 leading-tight">
          <p className="text-[13px] font-semibold">{BRAND.name}</p>
          <p className="text-[11px] text-ink-mute">Sent for Dami · WhatsApp</p>
        </div>
        <span className="ml-auto text-[11px] text-ink-mute tabular">6:02 pm</span>
      </div>

      <div aria-live="polite" className="mt-3 min-h-[100px] rounded-2xl rounded-tl-md bg-paper-2 px-3.5 py-3 text-[13.5px] leading-[1.5]">
        <p key={tone} className="tone-in">
          {TONES[tone]}{" "}
          <span className="font-mono text-[12.5px] font-medium underline decoration-ink/30 underline-offset-2">
            {BRAND.domain}/s/2K9F4
          </span>
        </p>
      </div>

      <div className="mt-3">
        <p id="tone-label" className="mb-1.5 text-[11px] font-medium text-ink-mute">
          Pick the tone. {BRAND.name} does the asking.
        </p>
        <div
          role="group"
          aria-labelledby="tone-label"
          className="grid grid-cols-4 gap-1 rounded-full bg-paper-2 p-1"
        >
          {(Object.keys(TONES) as Tone[]).map((t) => {
            const active = t === tone;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => setTone(t)}
                className={`h-8 rounded-full text-[12px] font-semibold transition-[background-color,color,box-shadow] duration-300 ease-out-expo ${
                  active
                    ? "bg-ink text-lime shadow-[0_4px_10px_-4px_rgba(15,36,24,0.6)]"
                    : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
