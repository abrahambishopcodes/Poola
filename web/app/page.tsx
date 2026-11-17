import { Faq } from "./_components/faq";
import { FinalCta } from "./_components/final-cta";
import { Groups } from "./_components/groups";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";
import { SiteFooter } from "./_components/site-footer";

export default function Home() {
  return (
    <>
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <Groups />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
