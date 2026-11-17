import { Faq } from "./_components/faq";
import { Groups } from "./_components/groups";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";

export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      <HowItWorks />
      <Groups />
      <Faq />
    </main>
  );
}
