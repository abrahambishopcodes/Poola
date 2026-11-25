import { BRAND } from "./brand";

const FAQS: { q: string; a: string }[] = [
  {
    q: `What can I do with ${BRAND.name}?`,
    a: "Log and split expenses with anyone, keep a running group for shared costs, raise money for one purpose, and run an ajo or esusu. If the money involves more than one person, it belongs here.",
  },
  {
    q: `Does the other person need to download ${BRAND.name}?`,
    a: "Not for expenses and groups. They get a link where they can see what they owe, check each expense and see where to pay. In an expense group, they can also add expenses if the group allows it. For ajo, every member needs the app.",
  },
  {
    q: `Does ${BRAND.name} hold my money?`,
    a: `No. You pay each other directly: the person you owe, the owner of a contribution group or the organizer of an ajo. ${BRAND.name} keeps the record. We plan to hold group and ajo money only through a licensed partner, and we'll say so clearly when that starts.`,
  },
  {
    q: "How does an ajo work?",
    a: "The organizer sets the amount, the number of slots, how often people pay and the start date. Each slot gets a number, which is its turn to collect. Every cycle, everyone pays the organizer and taps I've paid, and the organizer confirms. Then the organizer sends the pot to that cycle's number, who confirms receiving it.",
  },
  {
    q: `Does ${BRAND.name} guarantee an ajo or a contribution group?`,
    a: `No. ${BRAND.name} shows who has paid and whose turn it is, but it can't make anyone pay and doesn't recover money. Only join with people you know and trust.`,
  },
  {
    q: "How much does it cost?",
    a: "Logging shared costs, splitting them and tracking who owes what is free, with no limit on expenses, forever. Optional paid features for heavy users and group organizers will come later.",
  },
  {
    q: "Which banks does it work with?",
    a: "Any Nigerian bank. People transfer to each other directly. If someone pays you in cash, you can mark it as paid yourself.",
  },
  {
    q: `Will ${BRAND.name} spam my friends?`,
    a: "No. Reminders only go out when you send one or on the schedule you choose. They're never sent at night, and there's a limit on how often anyone hears from us. Anyone can snooze a reminder or opt out, and nobody is ever shamed in public.",
  },
  {
    q: "What if someone disagrees with an amount?",
    a: "They can check every expense and how it was split. If something is wrong, it can be corrected, and every change is kept in the history so everyone involved can see what changed.",
  },
  {
    q: "Can I track money I lend, not just expenses?",
    a: `Yes. Log the amount and mark that they owe it all. ${BRAND.name} doesn't lend money or charge interest.`,
  },
  {
    q: `Does ${BRAND.name} read my bank messages or connect to my bank?`,
    a: `No. You log each cost yourself, which takes a few seconds. You add your account number so people know where to pay you, but ${BRAND.name} never reads your SMS, notifications or bank balance.`,
  },
  {
    q: `When can I start using ${BRAND.name}?`,
    a: `${BRAND.name} isn't live yet. We're getting ready to launch in Nigeria. Tap "Get early access" to show your interest.`,
  },
];

export function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="mx-auto max-w-[1240px] scroll-mt-6 px-4 py-24 sm:px-8 sm:py-32"
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div className="lg:sticky lg:top-10 lg:self-start">
          <h2
            id="faq-title"
            className="font-display text-[clamp(2.4rem,5.4vw,4.5rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance"
          >
            Questions, answered.
          </h2>
          <p className="mt-5 max-w-[40ch] text-[17px] leading-relaxed text-ink-soft sm:text-[18px]">
            About splitting, collecting, ajo and how the money moves.
          </p>
        </div>

        <div className="border-t border-line">
          {FAQS.map((f, i) => (
            <details
              key={f.q}
              name="faq"
              open={i === 0}
              className="group border-b border-line"
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6 text-left [&::-webkit-details-marker]:hidden">
                <span className="font-display text-[clamp(1.15rem,1.7vw,1.4rem)] leading-snug font-bold tracking-[-0.015em]">
                  {f.q}
                </span>
                <span
                  aria-hidden="true"
                  className="relative mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-paper-2 transition-colors duration-300 group-open:bg-ink group-hover:bg-line"
                >
                  <span className="absolute h-[2px] w-3.5 rounded-full bg-ink transition-colors duration-300 group-open:bg-lime" />
                  <span className="absolute h-3.5 w-[2px] rounded-full bg-ink transition-[transform,opacity] duration-300 ease-out-expo group-open:scale-y-0 group-open:opacity-0" />
                </span>
              </summary>
              <p className="max-w-[62ch] pb-7 pr-12 text-[16.5px] leading-relaxed text-ink-soft">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
