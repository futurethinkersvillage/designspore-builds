import Image from "next/image";
import Link from "next/link";
import {
  Tent,
  Sparkle,
  Users,
  HouseLine,
  ChalkboardTeacher,
  Robot,
  Path,
  Lightbulb,
  ArrowRight,
  ArrowDown,
  Hammer,
  Bed,
  Wrench,
} from "@phosphor-icons/react/dist/ssr";

// DRAFT page (2026-11-28). Plan: portal-unreal/sharing/WEBPAGE_PLAN.md
// Copy rules: no cash prize figures, no sponsor or judge names until confirmed,
// "a path, not a promise" for building winners, no permits implied.

const IDEAS = [
  { icon: Tent, title: "Festivals & events", line: "Lay out a camp, a stage, or a whole festival ground." },
  { icon: Sparkle, title: "Art & light", line: "A sculpture for a golf hole, a light piece in the forest." },
  { icon: Users, title: "Pop-up villages", line: "A month-long village for 30 people, off the grid." },
  { icon: HouseLine, title: "Dwellings & village builds", line: "Zome clusters, cabins and the paths between them." },
  { icon: ChalkboardTeacher, title: "Gatherings & workshops", line: "Outdoor classrooms, retreats, markets." },
  { icon: Robot, title: "Maker & robotics builds", line: "Test courses for machines, builds for the makerspace." },
  { icon: Path, title: "Trails & landscape", line: "Back trails, bridges, shelters, lookouts." },
  { icon: Lightbulb, title: "Something nobody has tried", line: "The best idea might not fit a box. Bring it." },
];

const STEPS = [
  { n: "1", title: "Sign up", body: "Free. Takes about thirty seconds." },
  {
    n: "2",
    title: "Paste one line into Claude",
    body: "Claude's Wells Gray skill installs the tools, downloads the site and walks you through. No Unreal experience needed.",
  },
  {
    n: "3",
    title: "Plan it in 2D, build it in 3D",
    body: "Start with a 2D plan, then take it into the 3D map if you can. 3D entries are preferred. Models, layouts, even Blueprints and code. Your idea lives on its own layer, and the original map is never touched.",
  },
  {
    n: "4",
    title: "Submit your idea",
    body: "Claude packages your idea and uploads it to your account, ready for review.",
    soon: true,
  },
];

const RULES = [
  { t: "The original stays untouched.", b: "Every change sits on your own layer." },
  { t: "Water is sacred.", b: "The creek, the lake and the ponds never move. The 30 m around water is light-touch only." },
  { t: "What exists stays.", b: "Build next to the existing buildings, not on top of them." },
  { t: "The wilder the ground, the more freedom.", b: "The backcountry, about two-thirds of the property, is open to almost anything." },
  { t: "Real scale, real structure.", b: "Build things at true size that could stand. Fantasy is welcome in art. Label it as art." },
  { t: "Imagined, not permitted.", b: "A proposal is an idea, not a permit or an offer." },
];

const FAQ = [
  { q: "Is it free?", a: "The map and entering are free. Unreal Engine is free from Epic. You'll need Claude to run the setup skill." },
  {
    q: "Do I need Unreal Engine?",
    a: "Only for 3D. A 2D plan needs just Claude and the site package. 3D entries are preferred, and the skill helps you take a 2D plan into 3D.",
  },
  {
    q: "What computer do I need for 3D?",
    a: "A Windows 10 or 11 PC with 32 GB of RAM, a graphics card with 8 GB or more, and about 100 GB of free disk. Unreal Engine 5.9 is free from Epic, and the setup skill checks all of this for you.",
  },
  {
    q: "Is this a real place? Can I visit?",
    a: "Yes. It's a working golf & RV resort in Clearwater, BC, Canada, open to guests in season.",
    link: { href: "/tour", label: "Take the virtual tour" },
  },
  {
    q: "Who owns my idea? Can I use the map for my own projects?",
    a: "When you submit, you agree that Portal.Place may use what you send. The full terms, and a licence for the map, will be published before entries open.",
  },
  {
    q: "How are entries judged?",
    a: "Each competition round will publish its brief, rules, scoring and judges before it opens.",
  },
  {
    q: "Will my idea actually get built?",
    a: "Some will. The strongest ideas get a path to being tested or built on site. Nothing on this page is a permit or a promise to build a particular idea.",
  },
];

function MapLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-white/80 backdrop-blur">
      {children}
    </span>
  );
}

export default function BuildPage() {
  return (
    <div className="bg-[#0C0B0F] text-white">
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative flex min-h-[100svh] items-end overflow-hidden">
        <Image
          src="/images/build/map-valley.webp"
          alt="3D map of the valley: forest, meadows and the festival ground"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C0B0F] via-[#0C0B0F]/60 to-[#0C0B0F]/10" />
        <div className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-32 sm:pb-24">
          <p className="mb-5 text-xs font-medium uppercase tracking-[0.3em] text-amber">
            Open call · Clearwater, BC, Canada
          </p>
          <h1 className="max-w-3xl text-[clamp(2.75rem,10vw,6.5rem)] font-semibold leading-[0.95] tracking-tight">
            400 acres.
            <br />
            <span className="text-amber">Open for ideas.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 sm:text-xl">
            A golf &amp; RV resort on 400 acres, surrounded by Wells Gray Park, now
            open as a detailed 3D map. Download it and invent what happens here.
          </p>
          <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              href="/build/get"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-amber px-8 py-4 text-base font-semibold text-black transition hover:brightness-110"
            >
              Get the map <ArrowRight weight="bold" />
            </Link>
            <a
              href="#ideas"
              className="inline-flex items-center justify-center gap-2 px-2 py-3 text-base text-white/70 transition hover:text-white"
            >
              What can I build? <ArrowDown />
            </a>
          </div>
          <p className="mt-10 text-[11px] uppercase tracking-wider text-white/40">
            Image: the 3D map of the real site
          </p>
        </div>
      </section>

      {/* ── Thesis ───────────────────────────────────────── */}
      <section className="border-t border-white/10">
        <div className="mx-auto max-w-4xl px-6 py-20 sm:py-28">
          <p className="text-[clamp(1.6rem,4.5vw,2.75rem)] font-light leading-snug text-white/90">
            We don&apos;t hand you the plan. We give you a real place and its
            limits. <span className="text-amber">You invent what happens there.</span>
          </p>
        </div>
      </section>

      {/* ── What this is ─────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-6 pb-20 sm:pb-28">
        <div className="grid gap-10 md:grid-cols-3 md:gap-8">
          <div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
              <Image src="/images/build/real-valley.webp" alt="The valley at Wells Gray, from the air" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover" />
              <MapLabel>Real photo</MapLabel>
            </div>
            <h3 className="mt-6 text-xl font-semibold">A real place</h3>
            <p className="mt-2 leading-relaxed text-white/65">
              Six seasons running, about 3,000 guests a year. 45 RV sites, bunk
              cabins, a geodesic dome, a 120-person gazebo, golf, disc golf, a
              sauna, a private lake and creeks.
            </p>
          </div>
          <div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
              <Image src="/images/build/map-lake-stage.webp" alt="3D map: the lake with a festival stage beyond it" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover" />
              <MapLabel>3D map</MapLabel>
            </div>
            <h3 className="mt-6 text-xl font-semibold">A detailed 3D map of it</h3>
            <p className="mt-2 leading-relaxed text-white/65">
              Built in Unreal Engine from our own drone survey: the terrain, the
              buildings, the forest, the creek and the lake, at true scale.
            </p>
          </div>
          <div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
              <Image src="/images/build/map-festival-camping.webp" alt="3D map: a festival camping layout between the trees" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover" />
              <MapLabel>3D map · example idea</MapLabel>
            </div>
            <h3 className="mt-6 text-xl font-semibold">An open call</h3>
            <p className="mt-2 leading-relaxed text-white/65">
              Put your idea on your own layer and send it in. The strongest ideas
              get a path to being tested or built on site.
            </p>
          </div>
        </div>
      </section>

      {/* ── What you can make ────────────────────────────── */}
      <section id="ideas" className="scroll-mt-20 border-t border-white/10 bg-white/[0.02]">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-amber">What you can make</p>
          <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">
            Festivals, art, villages, and things we haven&apos;t thought of.
          </h2>
          <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {IDEAS.map(({ icon: Icon, title, line }) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
                <Icon size={28} className="text-amber" />
                <h3 className="mt-4 text-base font-semibold leading-snug sm:text-lg">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/55">{line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────── */}
      <section className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-amber">How it works</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">Four steps.</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="relative flex gap-5 rounded-2xl border border-white/10 p-5 sm:p-6 md:block">
                <span className="shrink-0 text-4xl font-semibold leading-none text-amber/90 md:text-5xl">{s.n}</span>
                <div>
                <h3 className="text-lg font-semibold md:mt-4">
                  {s.title}
                  {s.soon && (
                    <span className="ml-2 rounded-full border border-amber/40 px-2 py-0.5 align-middle text-[10px] font-medium uppercase tracking-wider text-amber">
                      Coming soon
                    </span>
                  )}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10 rounded-2xl border border-amber/30 bg-amber/[0.06] p-6 sm:p-8">
            <p className="text-base leading-relaxed text-white/85">
              <strong className="text-white">The download opens when the map is packaged.</strong>{" "}
              Sign up now and you&apos;ll get the setup line first.
            </p>
            <details className="group mt-4">
              <summary className="cursor-pointer list-none text-sm font-medium text-amber">
                What you&apos;ll need <span className="inline-block transition group-open:rotate-90">›</span>
              </summary>
              <ul className="mt-4 space-y-2 text-sm leading-relaxed text-white/65">
                <li className="text-white/85">For a 2D plan: Claude and the site package. No Unreal needed.</li>
                <li className="pt-2 text-white/85">For 3D:</li>
                <li>• A Windows 10 or 11 PC</li>
                <li>• 32 GB RAM and a graphics card with 8 GB or more</li>
                <li>• About 100 GB of free disk</li>
                <li>• Unreal Engine 5.9, free from Epic</li>
                <li>• Claude, to run the setup skill</li>
                <li className="pt-2 text-white/40">Download links are personal to your account.</li>
              </ul>
            </details>
          </div>
        </div>
      </section>

      {/* ── Ground rules ─────────────────────────────────── */}
      <section className="border-t border-white/10 bg-white/[0.02]">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 sm:py-28 lg:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-amber">Ground rules</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
              Zones decide what can change.
            </h2>
            <p className="mt-5 max-w-lg leading-relaxed text-white/60">
              Every part of the property sits in a zone. Some are locked, some are
              built for events or villages, and the backcountry is wide open.
            </p>
            <ul className="mt-8 space-y-5">
              {RULES.map((r) => (
                <li key={r.t} className="border-l-2 border-amber/60 pl-4">
                  <p className="font-semibold">{r.t}</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/60">{r.b}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative self-start overflow-hidden rounded-2xl border border-white/10">
            <Image
              src="/images/build/zones-draft.webp"
              alt="Draft zone map of the property"
              width={1387}
              height={1600}
              sizes="(min-width:1024px) 50vw, 100vw"
              className="h-auto w-full"
            />
            <MapLabel>Draft zone map</MapLabel>
          </div>
        </div>
      </section>

      {/* ── Competitions & prizes ────────────────────────── */}
      <section className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-amber">Competitions &amp; prizes</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">Competitions are coming.</h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/60">
            Themed rounds with a brief, a jury and a deadline will be announced
            here. Sign up to hear first.
          </p>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { icon: Hammer, t: "Get it built", b: "The strongest ideas get a path to being tested or built on site." },
              { icon: Bed, t: "Stay at Wells Gray", b: "Free nights at the resort." },
              { icon: Wrench, t: "Tool prizes", b: "From sponsor partners, announced soon." },
            ].map(({ icon: Icon, t, b }) => (
              <div key={t} className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-7">
                <Icon size={32} className="text-amber" />
                <h3 className="mt-5 text-xl font-semibold">{t}</h3>
                <p className="mt-2 leading-relaxed text-white/60">{b}</p>
              </div>
            ))}
          </div>
          <Link
            href="/build/get"
            className="mt-10 inline-flex items-center gap-2 rounded-full border border-amber/60 px-7 py-3.5 font-semibold text-amber transition hover:bg-amber hover:text-black"
          >
            Sign up to hear first <ArrowRight weight="bold" />
          </Link>
        </div>
      </section>

      {/* ── Who's behind it ──────────────────────────────── */}
      <section className="border-t border-white/10 bg-white/[0.02]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 sm:py-28 md:grid-cols-2">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl">
            <Image src="/images/build/real-meetup.webp" alt="A Future Thinkers meetup circle" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />
            <MapLabel>Real photo</MapLabel>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-amber">Who&apos;s behind it</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Mike &amp; Euvie Gilliland</h2>
            <p className="mt-5 leading-relaxed text-white/65">
              We host Future Thinkers, a podcast with over 10 million downloads,
              and we&apos;ve run the resort for six seasons, crowdfunded through
              our podcast. In 2027 we&apos;re hosting three test festivals with
              Otherworld. Portal.Place is our prototype for how people will live,
              learn and make things next, and this map is how we open it up.
            </p>
          </div>
        </div>
      </section>

      {/* ── Back a prize ─────────────────────────────────── */}
      <section className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-14 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold">Back a prize</h2>
            <p className="mt-2 max-w-xl text-white/60">
              Want your tools, your support or your name behind a competition?
              Talk to us.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-white/25 px-7 py-3.5 font-medium transition hover:border-white hover:bg-white hover:text-black"
          >
            Get in touch <ArrowRight />
          </Link>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────── */}
      <section className="border-t border-white/10 bg-white/[0.02]">
        <div className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Questions</h2>
          <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium">
                  {f.q}
                  <span className="text-2xl font-light text-amber transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-white/60">
                  {f.a}{" "}
                  {f.link && (
                    <Link href={f.link.href} className="text-amber underline-offset-4 hover:underline">
                      {f.link.label} →
                    </Link>
                  )}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-white/10">
        <Image src="/images/build/map-path-office.webp" alt="3D map: a path through the trees toward the resort office" fill sizes="100vw" className="object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C0B0F] to-[#0C0B0F]/40" />
        <div className="relative mx-auto max-w-4xl px-6 py-28 text-center sm:py-36">
          <h2 className="text-[clamp(2.25rem,7vw,4.5rem)] font-semibold leading-tight tracking-tight">
            Invent what happens here.
          </h2>
          <Link
            href="/build/get"
            className="mt-10 inline-flex items-center gap-2 rounded-full bg-amber px-9 py-4 text-base font-semibold text-black transition hover:brightness-110"
          >
            Get the map <ArrowRight weight="bold" />
          </Link>
        </div>
      </section>
    </div>
  );
}
