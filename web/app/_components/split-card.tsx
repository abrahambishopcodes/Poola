import { Check } from "./icons";

const PEOPLE = [
  { name: "Dami", note: "You paid", status: "you" },
  { name: "Tobi", note: "Paid by transfer", status: "paid" },
  { name: "Kene", note: "Reminder sent · Friendly", status: "owes" },
] as const;

export function SplitCard() {
  return (
    <article
      aria-label="Example split, with who has paid"
      className="relative w-full rounded-[24px] bg-paper p-5 shadow-[0_40px_80px_-36px_rgba(15,36,24,0.55),0_2px_8px_-2px_rgba(15,36,24,0.08)] ring-1 ring-ink/5 sm:p-6"
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-[22px] leading-tight font-bold tracking-[-0.02em]">
            Suya Friday
          </h3>
          <p className="text-[12px] text-ink-mute">Fri 14 Nov · split equally</p>
        </div>
        <p className="text-right">
          <span className="block font-display text-[26px] leading-none font-extrabold tracking-[-0.03em] tabular">
            ₦6,000
          </span>
          <span className="text-[11.5px] text-ink-mute">Dami paid</span>
        </p>
      </header>

      <ul className="mt-5 space-y-2">
        {PEOPLE.map((p) => (
          <li
            key={p.name}
            className="flex items-center gap-3 rounded-2xl bg-paper-2 px-3.5 py-3"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-paper font-display text-[14px] font-bold ring-1 ring-line">
              {p.name[0]}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[14px] font-semibold">{p.name}</span>
              <span className="block truncate text-[12px] text-ink-mute">{p.note}</span>
            </span>
            <span className="text-[15px] font-semibold tabular">₦2,000</span>
            {p.status === "paid" ? (
              <span className="pill-land grid h-7 w-[62px] place-items-center rounded-full bg-lime text-[11px] font-bold tracking-[0.06em] text-ink">
                PAID
              </span>
            ) : p.status === "owes" ? (
              <span className="grid h-7 w-[62px] place-items-center rounded-full text-[11px] font-semibold text-due ring-1 ring-due/30">
                Owes
              </span>
            ) : (
              <span className="grid h-7 w-[62px] place-items-center rounded-full text-[11px] font-semibold text-ink-mute ring-1 ring-line">
                Share
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px]">
        <span className="flex items-center gap-1.5 font-medium text-ink-soft">
          <Check size={14} />
          ₦2,000 of ₦4,000 back
        </span>
        <span className="text-ink-mute">Next reminder Friday</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
        <div className="h-full w-1/2 rounded-full bg-ink" />
      </div>
    </article>
  );
}
