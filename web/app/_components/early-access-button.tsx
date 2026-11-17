"use client";

import { useState } from "react";
import { ArrowRight, Check } from "./icons";

// Visual-only for now: shows a confirmation, stores nothing.
// Wire to the real sign-up form when it exists.
export function EarlyAccessButton({
  size = "lg",
  className = "",
}: {
  size?: "sm" | "lg";
  className?: string;
}) {
  const [done, setDone] = useState(false);
  const sizing =
    size === "lg" ? "h-13 px-6 text-[15px] gap-2.5" : "h-10 px-4 text-sm gap-2";

  return (
    <button
      type="button"
      onClick={() => setDone(true)}
      aria-live="polite"
      className={`group inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap transition-[background-color,transform,box-shadow] duration-300 ease-out-expo active:scale-[0.97] ${sizing} ${
        done
          ? "bg-lime text-ink shadow-[0_8px_20px_-10px_rgba(15,36,24,0.5)]"
          : "bg-ink text-lime shadow-[0_10px_24px_-12px_rgba(15,36,24,0.7)] hover:bg-[#183526] hover:shadow-[0_14px_28px_-12px_rgba(15,36,24,0.75)]"
      } ${className}`}
    >
      {done ? (
        <>
          <Check size={size === "lg" ? 18 : 16} />
          {size === "lg" ? (
            <>You&rsquo;re early. We&rsquo;ll tell you at launch.</>
          ) : (
            <>Thanks, launching soon</>
          )}
        </>
      ) : (
        <>
          Get early access
          <ArrowRight
            size={size === "lg" ? 18 : 16}
            className="transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5"
          />
        </>
      )}
    </button>
  );
}
