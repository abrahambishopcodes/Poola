"use client";

import { useEffect, useId, useRef, useState } from "react";
import { NAV } from "./nav";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-10 place-items-center rounded-full bg-paper/80 text-ink transition-colors duration-200 hover:bg-paper"
      >
        <span
          aria-hidden="true"
          className={`absolute h-[2px] w-4 rounded-full bg-ink transition-transform duration-300 ease-out-expo ${open ? "rotate-45" : "-translate-y-[4px]"}`}
        />
        <span
          aria-hidden="true"
          className={`absolute h-[2px] w-4 rounded-full bg-ink transition-transform duration-300 ease-out-expo ${open ? "-rotate-45" : "translate-y-[4px]"}`}
        />
      </button>

      <nav
        id={panelId}
        aria-label="Main"
        hidden={!open}
        className="absolute inset-x-3 top-[calc(100%+10px)] z-20 rounded-[22px] bg-paper p-2 shadow-[0_24px_50px_-20px_rgba(15,36,24,0.45)] ring-1 ring-ink/5"
      >
        <ul>
          {NAV.map((n) => (
            <li key={n.href}>
              <a
                href={n.href}
                onClick={() => setOpen(false)}
                className="block rounded-2xl px-4 py-3.5 font-display text-[19px] font-bold tracking-[-0.01em] text-ink transition-colors duration-200 hover:bg-paper-2"
              >
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
