import { BRAND } from "./brand";

const FAQS: { q: string; a: string }[] = [
  {
    q: `Does the other person need to download ${BRAND.name}?`,
    a: "No. They get a link on WhatsApp or SMS. From that page they can see what they owe, check each item, add something you missed, and pay. No download, no account.",
  },
  {
    q: `Does ${BRAND.name} hold my money?`,
    a: `No. When someone pays, the money goes straight from them to your bank account. ${BRAND.name} never holds it. Features that would need to hold money, like automatic ajo payouts, will only come with a licensed partner bank, and we'll say so clearly when they do.`,
  },
  {
    q: "How much does it cost?",
    a: "Logging shared costs, splitting them and tracking who owes what is free, with no limit on entries, forever. When someone pays through the link, a small payment processing fee applies, and they see it before they pay. Optional paid features for heavy users and group organisers will come later.",
  },
  {
    q: "Which banks does it work with?",
    a: "Any Nigerian bank. People can pay by card or bank transfer. If someone pays you in cash or outside the app, you can mark it as paid yourself.",
  },
  {
    q: `Will ${BRAND.name} spam my friends?`,
    a: "No. Reminders only go out at settle-up, on due dates, or on the schedule you choose. They're never sent at night, and there's a limit on how often anyone hears from us. Anyone can snooze a reminder or opt out, and nobody is ever shamed in public.",
  },
  {
    q: "What if someone disagrees with an amount?",
    a: "They can flag any item from their link. You'll see what they flagged and why. Every edit is kept in the tab's history, so both sides can see exactly what changed.",
  },
  {
    q: "Can I track money I lend, not just bills?",
    a: `Yes. Log a loan with a due date and, if you like, an instalment plan, and ${BRAND.name} reminds them when it's due. ${BRAND.name} doesn't lend money or charge interest.`,
  },
  {
    q: `Does ${BRAND.name} read my bank messages or connect to my bank?`,
    a: `No. You log each cost yourself, which takes a few seconds. ${BRAND.name} never reads your SMS, notifications or bank account.`,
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
            The things people ask most about splitting, paying and reminders.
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
