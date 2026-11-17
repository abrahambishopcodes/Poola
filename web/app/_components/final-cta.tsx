import Image from "next/image";
import { BRAND } from "./brand";
import { EarlyAccessButton } from "./early-access-button";

export function FinalCta() {
  return (
    <div className="px-2 sm:px-3">
      <section
        aria-labelledby="final-cta-title"
        className="relative isolate overflow-hidden rounded-[22px] bg-[linear-gradient(180deg,var(--sky-top)_0%,var(--sky-mid)_55%,var(--sky-low)_100%)] sm:rounded-[30px]"
      >
        <Image
          src="/hero/clouds.webp"
          alt=""
          fill
          sizes="100vw"
          className="-z-10 object-cover object-bottom opacity-80"
        />
        <div className="mx-auto max-w-[1240px] px-4 py-24 text-center sm:px-8 sm:py-32">
          <h2
            id="final-cta-title"
            className="isolate mx-auto max-w-[14ch] font-display text-[clamp(2.6rem,6vw,5rem)] leading-[0.96] font-extrabold tracking-[-0.04em] text-balance text-ink"
          >
            Your next shared bill,{" "}
            <span className="relative inline-block whitespace-nowrap">
              <span
                aria-hidden="true"
                className="absolute inset-x-[-0.08em] top-[0.14em] bottom-[0.02em] -z-10 -rotate-[1.5deg] rounded-[0.16em] bg-lime"
              />
              sorted.
            </span>
          </h2>
          <p className="mx-auto mt-6 max-w-[42ch] text-[17px] leading-relaxed text-ink sm:text-[19px]">
            {BRAND.name} is launching soon. Logging is free, forever, and only you
            need the app.
          </p>
          <div className="mt-9 flex justify-center">
            <EarlyAccessButton />
          </div>
        </div>
      </section>
    </div>
  );
}
