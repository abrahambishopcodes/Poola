import { Arrows } from "./icons";

const ENTRIES = [
  { what: "Gas refill, 12.5kg", who: "Kene", amount: "₦18,500" },
  { what: "Data, 20GB shared", who: "Dami", amount: "₦6,000" },
  { what: "Bread & eggs", who: "Tobi", amount: "₦2,400" },
  { what: "Bolt ride home", who: "Dami", amount: "₦3,250" },
];

export function TabCard() {
  return (
    <article
      aria-label="Example expense group with simplified payments"
      className="w-full rounded-[22px] bg-paper p-4 shadow-[0_30px_60px_-30px_rgba(15,36,24,0.45),0_2px_6px_-2px_rgba(15,36,24,0.08)] ring-1 ring-ink/5"
    >
      <header className="flex items-center justify-between">
        <div>
          <p className="font-display text-[17px] leading-tight font-bold tracking-[-0.01em]">
            Flat 3B
          </p>
          <p className="text-[11.5px] text-ink-mute">Expense group · November</p>
        </div>
        <span className="rounded-full bg-paper-2 px-2 py-0.5 text-[11px] font-medium text-ink-soft">
          14 expenses
        </span>
      </header>

      <ul className="mt-3 divide-y divide-line text-[12.5px]">
        {ENTRIES.map((e) => (
          <li key={e.what} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block truncate">{e.what}</span>
              <span className="text-[11px] text-ink-mute">{e.who} paid</span>
            </span>
            <span className="tabular">{e.amount}</span>
          </li>
        ))}
      </ul>

      <div className="mt-2 rounded-xl bg-paper-2 p-3">
        <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
          <Arrows size={14} />
          Simplified to 2 payments
        </p>
        <div className="mt-2 space-y-1.5 text-[12.5px]">
          <p className="flex justify-between">
            <span>Tobi → Dami</span>
            <span className="font-semibold tabular">₦1,950</span>
          </p>
          <p className="flex justify-between">
            <span>Dami → Kene</span>
            <span className="font-semibold tabular">₦4,300</span>
          </p>
        </div>
      </div>
    </article>
  );
}
