import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";

export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      <HowItWorks />
    </main>
  );
}
