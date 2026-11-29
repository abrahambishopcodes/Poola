import type { ReactNode } from "react";
import { BRAND } from "./brand";
import { ArrowRight, Check, Link as LinkIcon } from "./icons";

const panel =
  "relative overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,var(--sky-low)_0%,#eef6ff_100%)] p-5 sm:p-8";
const card =
  "rounded-[20px] bg-paper shadow-[0_24px_50px_-28px_rgba(15,36,24,0.4),0_1px_3px_rgba(15,36,24,0.06)] ring-1 ring-ink/5";

/* ---------- Step visuals ---------- */

function LogItVisual() {
  const splits = ["Equal", "Exact", "%", "Shares", "Full"];
  return (
    <div className={`${card} mx-auto w-full max-w-[380px] p-5`}>
      <p className="text-[12px] font-medium text-ink-mute">New expense</p>
      <p className="mt-2 font-display text-[44px] leading-none font-extrabold tracking-[-0.03em] tabular">
        ₦6,000
      </p>
      <p className="mt-1 text-[14px] text-ink-soft">Suya Friday · paid by you</p>

      <div className="mt-5 grid grid-cols-5 gap-1 rounded-full bg-paper-2 p-1 text-center text-[12px] font-semibold">
        {splits.map((s, i) => (
          <span
            key={s}
            className={`rounded-full py-1.5 ${i === 0 ? "bg-ink text-lime" : "text-ink-soft"}`}
          >
            {s}
          </span>
        ))}
      </div>

      <ul className="mt-4 space-y-2 text-[14px]">
        {["Dami (you)", "Tobi", "Kene"].map((n) => (
          <li key={n} className="flex items-center justify-between">
            <span className="flex items-center gap-2.5">
              <span className="grid size-5 place-items-center rounded-md bg-ink text-lime">
                <Check size={13} strokeWidth={2.6} />
              </span>
              {n}
            </span>
            <span className="font-medium tabular">₦2,000</span>
          </li>
        ))}
      </ul>

      <span className="mt-5 flex h-11 items-center justify-center rounded-full bg-ink text-[14px] font-semibold text-lime">
        Save expense
      </span>
    </div>
  );
}

const BEFORE = [
  ["Tobi", "Dami", "₦1,200"],
  ["Tobi", "Dami", "₦750"],
  ["Dami", "Kene", "₦6,600"],
  ["Kene", "Dami", "₦2,000"],
  ["Kene", "Dami", "₦300"],
];
const AFTER = [
  ["Tobi", "Dami", "₦1,950"],
  ["Dami", "Kene", "₦4,300"],
];

function SendItVisual() {
  return (
    <div className="mx-auto grid w-full max-w-[460px] gap-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
        <div className={`${card} p-3.5`}>
          <p className="text-[11.5px] font-medium text-ink-mute">5 debts</p>
          <ul className="mt-2 space-y-1.5 text-[12px] text-ink-mute">
            {BEFORE.map(([a, b, amt], i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="truncate">
                  {a} → {b}
                </span>
                <span className="tabular">{amt}</span>
              </li>
            ))}
          </ul>
        </div>
        <span className="grid size-9 place-items-center rounded-full bg-ink text-lime" aria-hidden="true">
          <ArrowRight size={16} />
        </span>
        <div className={`${card} p-3.5`}>
          <p className="text-[11.5px] font-medium text-ink-mute">2 payments</p>
          <ul className="mt-2 space-y-2.5 text-[13px]">
            {AFTER.map(([a, b, amt], i) => (
              <li key={i} className="leading-tight">
                <span className="block text-ink-soft">
                  {a} → {b}
                </span>
                <span className="font-display text-[20px] font-extrabold tracking-[-0.02em] tabular">
                  {amt}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={`${card} flex items-center gap-3 p-3.5`}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-paper-2 text-ink">
          <LinkIcon size={17} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-mono text-[13px] font-medium">
            {BRAND.domain}/s/2K9F4
          </span>
          <span className="block text-[12px] text-ink-mute">Sent to Tobi on WhatsApp</span>
        </span>
        <span className="text-[12px] font-medium text-ink-soft">Opened</span>
      </div>
    </div>
  );
}

function SettledVisual() {
  return (
    <div className={`${card} mx-auto w-full max-w-[380px] p-5`}>
      <div className="flex items-baseline justify-between">
        <p className="font-display text-[19px] font-bold tracking-[-0.01em]">Owed to you</p>
        <p className="text-[12px] text-ink-mute">₦3,000 of ₦4,000 back</p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
        <div className="h-full w-3/4 rounded-full bg-ink" />
      </div>

      <ul className="mt-4 space-y-2">
        <li className="flex items-center gap-3 rounded-2xl bg-paper-2 px-3.5 py-3">
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[14px] font-semibold">Tobi</span>
            <span className="block text-[12px] text-ink-mute">Paid by transfer · Fri</span>
          </span>
          <span className="text-[14px] font-semibold tabular">₦2,000</span>
          <span className="grid h-7 w-[62px] place-items-center rounded-full bg-lime text-[11px] font-bold tracking-[0.06em] text-ink">
            PAID
          </span>
        </li>
        <li className="flex items-center gap-3 rounded-2xl bg-paper-2 px-3.5 py-3">
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[14px] font-semibold">Kene</span>
            <span className="block text-[12px] text-ink-mute">₦1,000 left to pay</span>
          </span>
          <span className="text-[14px] font-semibold tabular">₦2,000</span>
          <span className="grid h-7 w-[62px] place-items-center rounded-full text-[11px] font-semibold text-ink-soft ring-1 ring-line-strong">
            Part
          </span>
        </li>
      </ul>

      <div className="mt-4 rounded-2xl border border-dashed border-line-strong px-3.5 py-3">
        <p className="text-[12px] font-medium text-ink-mute">Next reminder to Kene</p>
        <p className="mt-0.5 text-[13.5px]">
          Tuesday, 10:00 am · <span className="font-semibold">Friendly</span>
        </p>
        <p className="mt-1 text-[11.5px] text-ink-mute">Never at night. Kene can snooze it.</p>
      </div>
    </div>
  );
}

/* ---------- Section ---------- */

type Step = {
  n: number;
  title: string;
  body: string;
  detail: string;
  visual: ReactNode;
};

const STEPS: Step[] = [
  {
    n: 1,
    title: "Add it while you still remember",
    body: "Type the amount, name it and pick who's in. Split it equally, by exact amounts, by percentage or by shares, or mark that they owe it all. Add a photo if you want.",
    detail: "Log tonight's suya on its own, or keep adding to a group for your flat, trip or project.",
    visual: <LogItVisual />,
  },
  {
    n: 2,
    title: "See who owes who and send the link",
    body: `${BRAND.name} keeps one balance between you and each person. When a group settles up, Simplify payments can cut down the transfers. Share a link on WhatsApp or SMS, and they can see what they owe, check every expense and see where to pay. No download, no account.`,
    detail: "In an expense group, people can add expenses from their link too, if the group allows it.",
    visual: <SendItVisual />,
  },
  {
    n: 3,
    title: `${BRAND.name} does the asking`,
    body: "They pay you directly from any Nigerian bank, and you confirm it. Paid you in cash? Mark it paid yourself. Anyone who forgets gets a reminder in the tone you picked: Friendly, Neutral, Firm or Pidgin.",
    detail: `Paid in part? ${BRAND.name} keeps track of what's left.`,
    visual: <SettledVisual />,
  },
];

const FACTS = [
  { title: "Free to log, forever.", body: "No limits on expenses, ever." },
  { title: "You pay each other directly.", body: `${BRAND.name} keeps the record and doesn't hold the money.` },
  { title: "Every change is recorded.", body: "Edits show in the history for everyone involved." },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="mx-auto max-w-[1240px] scroll-mt-6 px-4 pt-24 pb-24 sm:px-8 sm:pt-32 sm:pb-32"
    >
      <div className="max-w-[720px]">
        <h2
          id="how-title"
          className="isolate font-display text-[clamp(2.4rem,5.4vw,4.5rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance"
        >
          <span className="whitespace-nowrap">Log it.</span>{" "}
          <span className="whitespace-nowrap">Send it.</span>{" "}
          <span className="relative inline-block whitespace-nowrap">
            <span
              aria-hidden="true"
              className="absolute inset-x-[-0.08em] top-[0.14em] bottom-[0.02em] -z-10 -rotate-[1.5deg] rounded-[0.16em] bg-lime"
            />
            Settled.
          </span>
        </h2>
        <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-ink-soft sm:text-[19px]">
          From a shared cost to the money landing in your account. For expenses
          and groups, only you need the app.
        </p>
      </div>

      <ol className="mt-16 space-y-16 sm:mt-20 sm:space-y-24">
        {STEPS.map((s, i) => (
          <li
            key={s.n}
            className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16"
          >
            <div className={`min-w-0 ${i % 2 === 1 ? "lg:order-2" : ""}`}>
              <h3 className="flex items-start gap-4 font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.05] font-bold tracking-[-0.03em]">
                <span
                  aria-label={`Step ${s.n}:`}
                  className="mt-[0.08em] grid size-10 shrink-0 place-items-center rounded-full bg-ink text-[17px] leading-none font-extrabold tracking-normal text-paper sm:size-11 sm:text-[18px]"
                >
                  {s.n}
                </span>
                <span className="max-w-[18ch] text-balance">{s.title}</span>
              </h3>
              <p className="mt-4 max-w-[50ch] text-[16.5px] leading-relaxed text-ink-soft">
                {s.body}
              </p>
              <p className="mt-4 flex max-w-[50ch] items-start gap-2 text-[14.5px] font-medium text-ink">
                <Check size={17} className="mt-0.5 shrink-0" />
                {s.detail}
              </p>
            </div>
            <div className={`${panel} min-w-0 ${i % 2 === 1 ? "lg:order-1" : ""}`}>
              {s.visual}
            </div>
          </li>
        ))}
      </ol>

      <ul className="mt-20 grid gap-px overflow-hidden rounded-[24px] bg-line ring-1 ring-line sm:mt-28 lg:grid-cols-3">
        {FACTS.map((f) => (
          <li key={f.title} className="bg-paper px-6 py-6">
            <p className="font-display text-[19px] leading-tight font-bold tracking-[-0.01em]">
              {f.title}
            </p>
            <p className="mt-1.5 text-[15px] text-ink-soft">{f.body}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[12px] text-ink-mute">Names and amounts above are examples.</p>
    </section>
  );
}
