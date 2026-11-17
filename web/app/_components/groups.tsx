import { BRAND } from "./brand";
import { Check } from "./icons";

type Feature = {
  label: string;
  title: string;
  body: string;
  points: string[];
};

const FEATURES: Feature[] = [
  {
    label: "Soon after launch",
    title: "Collections and pots",
    body: `Set the amount and a deadline, share one link in the group chat, and see who has paid. ${BRAND.name} reminds the ones who haven't, and the money goes straight to your account.`,
    points: ["Class and departmental dues", "Trips, parties and aso-ebi", "Church and association levies"],
  },
  {
    label: "Later",
    title: "Ajo and esusu circles",
    body: "A fair payout order everyone can see, with every contribution and payout tracked month by month. Automatic debits and payouts will only come with a licensed partner bank.",
    points: ["Payout order agreed upfront", "Everyone sees who has paid in"],
  },
  {
    label: "Later",
    title: "Shared subscriptions",
    body: `Stop fronting the family or team plan every month. Everyone pays their share before it renews, and ${BRAND.name} reminds anyone who hasn't.`,
    points: ["Each person pays their own share", `${BRAND.name} never asks for your logins`],
  },
];

export function Groups() {
  return (
    <div className="px-2 sm:px-3">
      <section
        id="groups"
        aria-labelledby="groups-title"
        className="scroll-mt-6 overflow-hidden rounded-[22px] bg-ink text-paper sm:rounded-[30px]"
      >
        <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-8 sm:py-28">
          <div className="grid items-end gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
            <h2
              id="groups-title"
              className="isolate font-display text-[clamp(2.4rem,5.4vw,4.5rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance"
            >
              Collect from five people or{" "}
              <span className="relative inline-block whitespace-nowrap text-ink">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.08em] top-[0.14em] bottom-[0.02em] -z-10 -rotate-[1.5deg] rounded-[0.16em] bg-lime"
                />
                five hundred.
              </span>
            </h2>
            <p className="max-w-[46ch] text-[17px] leading-relaxed text-[#c9d6cd] sm:text-[18px]">
              Class dues, trip pots, aso-ebi money. Everyone gets their own link,
              and you see who&rsquo;s paid without matching transfer screenshots
              to names.
            </p>
          </div>

          <ul className="mt-14 grid gap-12 border-t border-white/15 pt-10 sm:mt-20 md:grid-cols-3 md:gap-10 lg:gap-14">
            {FEATURES.map((f) => (
              <li key={f.title} className="min-w-0">
                <span className="inline-flex h-7 items-center rounded-full bg-white/[0.08] px-3 text-[12px] font-semibold text-[#d9e4dc] ring-1 ring-white/10">
                  {f.label}
                </span>
                <h3 className="mt-5 font-display text-[clamp(1.5rem,2.2vw,1.9rem)] leading-[1.1] font-bold tracking-[-0.025em]">
                  {f.title}
                </h3>
                <p className="mt-3 text-[16px] leading-relaxed text-[#c9d6cd]">{f.body}</p>
                <ul className="mt-5 space-y-2 text-[14.5px] font-medium">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-lime" />
                      {p}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
