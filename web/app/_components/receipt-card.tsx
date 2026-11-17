import { BRAND } from "./brand";
import { Check } from "./icons";

const ITEMS = [
  { note: "Suya, 6 sticks", amount: "₦3,000" },
  { note: "Zobo × 3", amount: "₦1,500" },
  { note: "Masa", amount: "₦1,500" },
];

export function ReceiptCard() {
  return (
    <article
      aria-label="Example split receipt, marked paid"
      className="relative w-full rounded-[24px] bg-paper p-5 shadow-[0_40px_80px_-36px_rgba(15,36,24,0.55),0_2px_8px_-2px_rgba(15,36,24,0.08)] ring-1 ring-ink/5 sm:p-6"
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium text-ink-mute">Split receipt</p>
          <h3 className="mt-0.5 font-display text-[22px] leading-tight font-bold tracking-[-0.02em]">
            Suya Friday
          </h3>
          <p className="text-[12px] text-ink-mute">Fri 14 Nov · Dami, Tobi, Kene</p>
        </div>
        <span className="rounded-full bg-paper-2 px-2.5 py-1 font-mono text-[11px] text-ink-soft tabular">
          PL-2K9F4
        </span>
      </header>

      <ul className="mt-5 space-y-2 text-[13.5px]">
        {ITEMS.map((i) => (
          <li key={i.note} className="flex items-baseline justify-between gap-3">
            <span className="text-ink-soft">{i.note}</span>
            <span className="h-px flex-1 translate-y-[-3px] border-b border-dotted border-line-strong" />
            <span className="tabular">{i.amount}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[12.5px] text-ink-mute">
        <span>Paid by Dami · split 3 ways</span>
        <span className="tabular">₦6,000</span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4 rounded-2xl bg-paper-2 px-4 py-3.5">
        <div>
          <p className="text-[12.5px] text-ink-soft">Tobi owes Dami</p>
          <p className="font-display text-[34px] leading-none font-extrabold tracking-[-0.03em] tabular">
            ₦2,000
          </p>
        </div>
        <p className="flex items-center gap-1 pb-0.5 text-[12px] font-medium text-ink-soft">
          <Check size={14} />
          Paid 14 Nov, 2:02 pm
        </p>
      </div>

      <p className="mt-3 text-[11px] text-ink-mute">
        Verify at {BRAND.domain}/verify
      </p>

      {/* Sits over the dotted leaders, never over an amount. */}
      <span aria-hidden="true" className="absolute top-[118px] left-[54%] -translate-x-1/2 sm:top-[124px]">
        <span className="stamp-land block rotate-[-11deg] rounded-lg border-[3px] border-ink bg-lime px-3 py-1 font-display text-[26px] leading-none font-extrabold tracking-[0.08em] text-ink shadow-[0_8px_18px_-8px_rgba(15,36,24,0.5)]">
          PAID
        </span>
      </span>
    </article>
  );
}
