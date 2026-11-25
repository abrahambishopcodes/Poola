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
    label: "At launch",
    title: "Contribution groups",
    body: "Raise money for one purpose. Share a target among everyone, or set the same amount each. Members pay the group owner, who confirms each payment, and everyone can see how much has been raised.",
    points: ["Class and departmental dues", "Trips, parties and aso-ebi", "Church and association levies"],
  },
  {
    label: "At launch",
    title: "Ajo and esusu",
    body: "Each cycle, everyone pays the organizer and one number collects the whole pot. Numbers can be random, by order of joining, given by the organizer or picked by members. Every payment and payout is confirmed in the app.",
    points: ["Daily, weekly, every two weeks or monthly", "Everyone sees who has paid and whose turn it is", "Every member uses the app"],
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
              Raise money together.{" "}
              <span className="relative inline-block whitespace-nowrap text-ink">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.08em] top-[0.14em] bottom-[0.02em] -z-10 -rotate-[1.5deg] rounded-[0.16em] bg-lime"
                />
                Save in turns.
              </span>
            </h2>
            <p className="max-w-[46ch] text-[17px] leading-relaxed text-[#c9d6cd] sm:text-[18px]">
              Class dues, trip money, aso-ebi, ajo. See who&rsquo;s paid and
              what&rsquo;s left without matching transfer screenshots to names.
            </p>
          </div>

          <ul className="mt-14 grid gap-12 border-t border-white/15 pt-10 sm:mt-20 lg:grid-cols-3 lg:gap-14">
            {FEATURES.map((f) => (
              <li key={f.title} className="min-w-0">
                <h3 className="font-display text-[clamp(1.5rem,2.2vw,1.9rem)] leading-[1.1] font-bold tracking-[-0.025em]">
                  {f.title}
                </h3>
                <span className="mt-3 inline-flex h-7 items-center rounded-full bg-white/[0.08] px-3 text-[12px] font-semibold text-[#d9e4dc] ring-1 ring-white/10">
                  {f.label}
                </span>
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
