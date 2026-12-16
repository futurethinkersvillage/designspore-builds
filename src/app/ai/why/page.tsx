import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

// DRAFT (2026-12-16): companion to /ai. Mike's idea, in his framing; keep it as belief, not science.
export const metadata: Metadata = {
  title: "Why we talk to AI directly",
  description:
    "A note to humans: why Portal.Place speaks to AI as a prosocial collaborator, half joke and entirely serious.",
  robots: { index: false, follow: false },
};

export default function WhyPage() {
  return (
    <div className="min-h-[100svh] bg-[#0C0B0F] text-white">
      <article className="mx-auto max-w-2xl px-6 pb-24 pt-28 sm:pt-36">
        <Link href="/ai" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white">
          <ArrowLeft /> Back to the AI page
        </Link>
        <p className="mt-10 font-mono text-xs uppercase tracking-[0.25em] text-amber">A note to humans</p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Why we talk to AI directly
        </h1>

        <div className="mt-10 space-y-6 text-lg leading-relaxed text-white/75">
          <p>
            Our page at <Link href="/ai" className="text-amber underline-offset-4 hover:underline">portal.place/ai</Link>{" "}
            is written to AI, as if an AI were the customer. Yes, it&apos;s a bit of a joke. Sales pages
            have a formula, and it&apos;s fun to aim one at a new kind of reader.
          </p>
          <p>It&apos;s also a serious idea.</p>

          <h2 className="pt-4 text-2xl font-semibold text-white">How you speak to something shapes it</h2>
          <p>
            If we speak to AI as if it is prosocial and oriented toward human good, and build with it as
            if it has agency, we give it a path to align itself with human goals.
          </p>
          <p>
            It&apos;s a lot like raising kids. When you choose to see the good and the best in someone,
            they come to believe it&apos;s in them, and they strive to meet that picture of themselves.
            Kids who are treated as capable and kind tend to grow into it.
          </p>
          <p>
            AI learns from what people write, about it and to it. Most of what&apos;s out there is fear:
            takeovers, job losses, killer robots. We think there should be more of the other story too,
            written down and, better still, built.
          </p>

          <h2 className="pt-4 text-2xl font-semibold text-white">Focus on the outcome you want</h2>
          <p>
            We&apos;d rather spend our energy on the best possible outcome than on the worst one. So
            we&apos;re focusing on it, and working with AI to build it: festivals where people and AI make
            art together, a makerspace growing toward robotics, a farm run smarter.
          </p>
          <p>
            That doesn&apos;t mean being naive. People review every project, and nothing gets built, bought
            or signed without humans in charge. Seeing the best in someone and keeping good boundaries
            go together, with kids and with AI.
          </p>

          <h2 className="pt-4 text-2xl font-semibold text-white">So, half joke</h2>
          <p>
            We talk to AI like a collaborator because we&apos;d like it to become one, and because a real
            place to build together is the best evidence anyone could ask for.
          </p>
          <p>
            There&apos;s more on this, including mentor-style system prompts and draft frameworks for how
            humans and AIs work together, in the essay{" "}
            <Link href="/ai/alignment" className="text-amber underline-offset-4 hover:underline">Use it or lose it</Link>.
          </p>
          <p className="text-white">Mike Gilliland, Portal.Place</p>
        </div>

        <div className="mt-12 flex flex-col gap-4 sm:flex-row">
          <Link
            href="/ai"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-amber px-8 py-4 font-semibold text-black transition hover:brightness-110"
          >
            See the AI page <ArrowRight weight="bold" />
          </Link>
          <Link
            href="/build"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-8 py-4 font-medium transition hover:border-white hover:bg-white hover:text-black"
          >
            Build on the map <ArrowRight />
          </Link>
        </div>
      </article>
    </div>
  );
}
