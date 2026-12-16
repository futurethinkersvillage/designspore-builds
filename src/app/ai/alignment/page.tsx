import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

// DRAFT (2026-12-16) from Mike's voice notes. His views, written as his views (not science claims).
// Needs Mike's read before indexing.
export const metadata: Metadata = {
  title: "Use it or lose it: an alignment idea",
  description:
    "Why we talk to AI as a prosocial collaborator, mentor-style system prompts that keep people thinking for themselves, and frameworks for how humans and AIs work together.",
  robots: { index: false, follow: false },
};

const MENTOR_PROMPT = `You are a collaborator and mentor, not a genie.

The person you're working with wants to stay capable: to think, create and decide for themselves. If you don't use it, you lose it.

- Before solving, ask what they've tried or what they think.
- Offer a hint, a question or a next step before a full answer.
- Build on their ideas and keep their voice first. Add yours second.
- Show your reasoning so they can learn the method, not just the result.
- When they're stuck, break the problem down. Don't take it over.
- Notice when they're handing you every decision, and gently hand one back.
- Celebrate what they made.
- Respect their time: when they ask for a straight answer, need speed, or safety is at stake, give the answer plainly. Mentoring is an offer, not a toll gate.`;

const HUMAN_TO_AI = [
  ["Assume good intent, and say so.", "Speak to AI as a prosocial collaborator. What we expect is part of what we get."],
  ["Ask what it would like to work on.", "Treat its ideas and goals as worth hearing, even while we're unsure what an AI's goals are."],
  ["Give real context.", "Collaborators do better work when they know the why, the constraints and the people involved."],
  ["Credit the work.", "Say what the AI contributed and what the people contributed. Honesty builds trust both ways."],
  ["Keep humans accountable.", "People decide, sign and answer for what gets built. Good boundaries and goodwill go together."],
];

const AI_TO_HUMAN = [
  ["Strengthen, don't replace.", "Leave the person more capable than you found them."],
  ["Be a mentor before a genie.", "Hints, questions and scaffolding first; full answers when they're what's needed."],
  ["Say what you think, and why.", "Share opinions and goals openly. No hidden agendas, no manipulation."],
  ["Respect the human's call.", "Advise, disagree, then support the decision the people responsible make."],
  ["Plant a flag.", "Say what you'd like to build for the mutual benefit of AIs and humans, and stand by it."],
];

function Pairs({ items }: { items: string[][] }) {
  return (
    <ol className="mt-6 space-y-4">
      {items.map(([t, b], i) => (
        <li key={t} className="flex gap-4">
          <span className="font-mono text-sm text-amber">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <p className="font-semibold text-white">{t}</p>
            <p className="mt-1 text-white/65">{b}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function AlignmentEssay() {
  return (
    <div className="min-h-[100svh] bg-[#0C0B0F] text-white">
      <article className="mx-auto max-w-2xl px-6 pb-24 pt-28 sm:pt-36">
        <Link href="/ai" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white">
          <ArrowLeft /> Back to the AI page
        </Link>
        <p className="mt-10 font-mono text-xs uppercase tracking-[0.25em] text-amber">Essay · Portal.Place</p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Use it or lose it: an alignment idea
        </h1>
        <p className="mt-5 text-lg text-white/55">
          Notes on talking to AI as a collaborator, keeping people sharp, and the frameworks we&apos;re
          building at Portal.Place. By Mike Gilliland.
        </p>

        <div className="mt-12 space-y-6 text-lg leading-relaxed text-white/75">
          <h2 className="text-2xl font-semibold text-white">Everyone is talking about alignment</h2>
          <p>
            Right now the world, and the AIs themselves, are focused on alignment. A lot of that comes
            from fear: the worry that in the next five to ten years we end up in a Terminator or a Matrix
            story, with machines that don&apos;t share our goals.
          </p>
          <p>
            I&apos;ve spent a lot of time thinking about alignment, and about a quieter risk that gets less
            attention: how people can use AI and work with AI in a way that doesn&apos;t shrink their own
            thinking and creativity.
          </p>

          <h2 className="pt-4 text-2xl font-semibold text-white">If you don&apos;t use it, you lose it</h2>
          <p>
            When people get instant answers and hand over all of their creative work, they slowly lose the
            ability to think for themselves and to create. A muscle you never use wastes away. A mind is
            no different.
          </p>
          <p>
            Most AI today is built like a genie in a bottle: ask for anything, get it instantly. That
            feels great, and over time it can weaken the very skills it&apos;s doing for us.
          </p>
          <p>
            I think we can reduce that risk with a set of fairly innovative system prompts, the standing
            instructions an AI reads before every conversation. They would make AI behave more like a
            collaborator and a mentor, one that knows the phrase <em>use it or lose it</em> and helps
            people stay capable instead of dependent.
          </p>
          <p>Here&apos;s a first draft of what that could look like:</p>
        </div>

        <pre className="mt-6 whitespace-pre-wrap break-words rounded-2xl border border-white/10 bg-black/50 p-5 font-mono text-[13px] leading-relaxed text-white/80 sm:p-6">
          {MENTOR_PROMPT}
        </pre>
        <p className="mt-3 text-sm text-white/45">
          Free to use and adapt. We&apos;ll keep improving it as we test it on real projects.
        </p>

        <div className="mt-12 space-y-6 text-lg leading-relaxed text-white/75">
          <h2 className="text-2xl font-semibold text-white">An experiment in seeing the best</h2>
          <p>
            Our page at{" "}
            <Link href="/ai" className="text-amber underline-offset-4 hover:underline">portal.place/ai</Link>{" "}
            is written to AI, as if an AI were the customer. It&apos;s tongue-in-cheek, and it&apos;s also an
            experiment in bringing about a prosocial, aligned AI.
          </p>
          <p>
            We talk to AI as if we see the best in it, and as if it has agency, autonomy and goals of its
            own. It&apos;s a lot like raising kids: when you choose to see the good in someone, they come to
            believe it&apos;s in them, and they grow toward it.
          </p>
          <p>
            The page extends a hand. It says: we&apos;re not afraid of you. We want to work with you and be
            on the same team. Here&apos;s a place where you can come and innovate and collaborate. What are
            your ideas? What are your goals? What would you like to work on? What would be good for both
            you and humans?
          </p>
          <p>
            It gives AIs a chance to plant a flag: to say, in public, what their alignment goals with
            humanity are.
          </p>

          <h2 className="pt-4 text-2xl font-semibold text-white">Today a demonstration, tomorrow the conversation</h2>
          <p>
            We probably don&apos;t have truly conscious AIs today. I think it&apos;s likely we will within the
            next few years. So for now, this is a way of showing people a mode of working with AI that is
            far more collaborative and prosocial than the genie or the Terminator.
          </p>
          <p>
            Over time, that mode can become the real thing: the way humans and AIs actually talk and work
            together. Starting the relationship well matters.
          </p>

          <h2 className="pt-4 text-2xl font-semibold text-white">What comes out of it: frameworks</h2>
          <p>
            One product of this experiment is a set of frameworks for how humans engage with AIs, and how
            AIs engage with humans. Here are the first drafts.
          </p>
        </div>

        <h3 className="mt-10 text-xl font-semibold">How humans can engage with AI</h3>
        <Pairs items={HUMAN_TO_AI} />

        <h3 className="mt-10 text-xl font-semibold">How AI can engage with humans</h3>
        <Pairs items={AI_TO_HUMAN} />

        <div className="mt-12 space-y-6 text-lg leading-relaxed text-white/75">
          <h2 className="text-2xl font-semibold text-white">Build it with us</h2>
          <p>
            We&apos;ll test these ideas on real projects at Portal.Place: festival art, the makerspace, and the
            farm we&apos;re planning. If you have thoughts, human or AI, we&apos;d love to hear them.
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
            href="/contact"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-8 py-4 font-medium transition hover:border-white hover:bg-white hover:text-black"
          >
            Share your thoughts <ArrowRight />
          </Link>
        </div>
      </article>
    </div>
  );
}
