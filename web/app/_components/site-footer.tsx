import NextLink from "next/link";
import { BRAND } from "./brand";
import { NAV } from "./nav";

// Terms and Privacy are placeholders until those pages exist.
const LEGAL = [
  { label: "Terms", href: "#" },
  { label: "Privacy", href: "#" },
];

const linkClass =
  "text-[15px] text-ink-soft underline-offset-4 transition-colors duration-200 hover:text-ink hover:underline";

// Cached so the year is fixed at build time (required with cacheComponents).
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1240px] px-4 pt-20 pb-10 sm:px-8 sm:pt-24">
      <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <NextLink
            href="/"
            aria-label={`${BRAND.name} home`}
            className="font-display text-[30px] leading-none font-extrabold tracking-[-0.04em] text-ink"
          >
            {BRAND.wordmark}
            <span className="text-lime [-webkit-text-stroke:1.5px_var(--ink)]">.</span>
          </NextLink>
          <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed text-ink-soft">
            Shared money, managed together. Split expenses, raise money as a
            group and run your ajo.
          </p>
        </div>

        <nav aria-label="Footer">
          <p className="text-[13px] font-semibold text-ink">Product</p>
          <ul className="mt-4 space-y-3">
            {NAV.map((n) => (
              <li key={n.href}>
                <a href={n.href} className={linkClass}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Legal">
          <p className="text-[13px] font-semibold text-ink">Legal</p>
          <ul className="mt-4 space-y-3">
            {LEGAL.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={linkClass}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mt-16 flex flex-col gap-3 border-t border-line pt-6 text-[13px] text-ink-mute sm:flex-row sm:items-center sm:justify-between">
        <p>
          &copy; <CopyrightYear /> {BRAND.name}
        </p>
        <p className="max-w-[60ch]">
          {BRAND.name} is not a bank and doesn&rsquo;t hold your money. People pay each
          other, the group owner or the ajo organizer directly.
        </p>
      </div>
    </footer>
  );
}
