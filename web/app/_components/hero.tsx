import Image from "next/image";
import NextLink from "next/link";
import { BRAND } from "./brand";
import { EarlyAccessButton } from "./early-access-button";
import { Check, Play } from "./icons";
import { MobileMenu } from "./mobile-menu";
import { NAV } from "./nav";
import { SplitCard } from "./split-card";
import { TabCard } from "./tab-card";
import { ToneReminder } from "./tone-reminder";


export function Hero() {
  return (
    <div className="px-2 pt-2 sm:px-3 sm:pt-3">
      <section
        aria-labelledby="hero-title"
        className="relative isolate overflow-hidden rounded-[22px] bg-[linear-gradient(180deg,var(--sky-top)_0%,var(--sky-mid)_48%,var(--sky-low)_78%,var(--paper)_100%)] sm:rounded-[30px]"
      >
        <Image
          src="/hero/clouds.webp"
          alt=""
          fill
          preload
          sizes="100vw"
          className="-z-10 object-cover object-bottom"
        />

        {/* Nav */}
        <header className="relative mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 pt-4 sm:px-8 sm:pt-6">
          <NextLink
            href="/"
            aria-label={`${BRAND.name} home`}
            className="font-display text-[26px] leading-none font-extrabold tracking-[-0.04em] text-ink"
          >
            {BRAND.wordmark}
            <span className="text-lime [-webkit-text-stroke:1.5px_var(--ink)]">.</span>
          </NextLink>
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1 rounded-full bg-paper/25 p-1 ring-1 ring-paper/40">
              {NAV.map((n) => (
                <li key={n.href}>
                  <a
                    href={n.href}
                    className="block rounded-full px-4 py-2 text-[14px] font-medium text-ink transition-colors duration-200 hover:bg-paper/70"
                  >
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <EarlyAccessButton size="sm" />
            <MobileMenu />
          </div>
        </header>

        {/* Copy */}
        <div className="relative mx-auto max-w-[1240px] px-4 pt-14 text-center sm:px-8 sm:pt-20 lg:pt-24">
          <h1
            id="hero-title"
            className="mx-auto max-w-[12ch] font-display text-[clamp(2.9rem,7.2vw,6rem)] leading-[0.94] font-extrabold tracking-[-0.04em] text-balance text-ink"
          >
            Split anything with{" "}
            <span className="relative inline-block whitespace-nowrap">
              <span
                aria-hidden="true"
                className="absolute inset-x-[-0.08em] top-[0.14em] bottom-[0.02em] -z-10 -rotate-[1.5deg] rounded-[0.16em] bg-lime"
              />
              anyone.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-[44ch] text-[17px] leading-relaxed text-ink sm:text-[19px]">
            Log shared costs in seconds, see who owes who, and settle up from
            any bank. Only you need the app.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <EarlyAccessButton />
            <a
              href="#how-it-works"
              className="inline-flex h-13 items-center gap-2 rounded-full bg-paper/85 px-6 text-[15px] font-semibold text-ink transition-colors duration-200 hover:bg-paper"
            >
              <Play size={15} />
              See how it works
            </a>
          </div>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-medium text-ink">
            <li className="flex items-center gap-1.5">
              <Check size={16} />
              Free to log, forever
            </li>
            <li className="flex items-center gap-1.5">
              <Check size={16} />
              {BRAND.name} sends the reminders, nicely
            </li>
          </ul>
        </div>

        {/* Product stage */}
        <div className="relative mx-auto mt-14 max-w-[1180px] px-4 pb-10 sm:mt-16 sm:px-8 sm:pb-14">
          <p className="mb-3 text-center text-[11px] font-medium text-ink/60 lg:hidden">
            Example tab, split and reminder
          </p>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_1.25fr_1fr] lg:gap-7">
            <div className="hidden lg:block lg:translate-y-14 lg:-rotate-[3deg]">
              <TabCard />
            </div>
            <div className="mx-auto w-full min-w-0 max-w-[440px]">
              <SplitCard />
            </div>
            <div className="mx-auto w-full min-w-0 max-w-[400px] lg:translate-y-10 lg:rotate-[2.5deg]">
              <ToneReminder />
            </div>
          </div>
          <p className="mt-6 hidden text-center text-[11px] font-medium text-ink/55 lg:block">
            Example tab, split and reminder
          </p>
        </div>
      </section>
    </div>
  );
}
