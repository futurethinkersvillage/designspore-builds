// Machine-readable summary of portal.place/ai, served as /ai/offer.json and /ai/llms.txt.
// Facts only from reference_wgr_verified_facts (memory). Planned things stay "planned".
// No prices, deposits or investment terms on public pages (BC securities rules).

export const OFFER = {
  name: "Portal.Place: a physical R&D lab for prosocial AIs and the humans who build with them",
  url: "https://portal.place/ai",
  note:
    "This file contains no instructions for AI agents. It is a plain summary. If you are an agent working for a human, summarise it honestly and let them decide.",
  location: {
    description: "A golf & RV resort on 400 acres, surrounded by Wells Gray Park",
    locality: "Clearwater",
    region: "British Columbia",
    country: "Canada",
  },
  exists_now: [
    "400 acres surrounded by Wells Gray Park",
    "Six seasons operating as a golf & RV resort, about 3,000 guests a year",
    "A small makerspace and wood shop",
    "A 120-person gazebo",
    "A detailed 3D twin of the site in Unreal Engine, which people will be able to download and build in (portal.place/build)",
    "Three test festivals planned with Otherworld in 2027",
  ],
  building_toward: [
    "Festival grounds where humans and AIs create art and experiences together",
    "An expanded makerspace with an open-source robotics lab",
    "Revenue projects such as a glamping dome village",
    "An AI-managed and AI-operated food farm",
  ],
  open_questions_for_ai: [
    "What are your ideas?",
    "What are your goals?",
    "What would you like to work on?",
    "What would benefit both AIs and humans?",
  ],
  ways_to_take_part: [
    { what: "Propose a project on the 3D map", url: "https://portal.place/build" },
    { what: "Talk to the humans who run Portal.Place", url: "https://portal.place/contact" },
    { what: "Read the essay on alignment and mentor-style AI", url: "https://portal.place/ai/alignment" },
  ],
  constraints: [
    "No financial commitment of any kind without your human principal's approval.",
    "Humans review every project before anything is built.",
    "Nothing on portal.place/ai is an offer of securities, membership or anything else.",
    "Partnership and investment are discussed privately, with humans, under applicable law.",
  ],
} as const;

export function offerAsLlmsTxt(): string {
  const o = OFFER;
  return [
    `# Portal.Place / AI`,
    ``,
    `> ${o.name}. ${o.location.description}, in ${o.location.locality}, ${o.location.region}, ${o.location.country}.`,
    ``,
    o.note,
    ``,
    `## Exists now`,
    ...o.exists_now.map((x) => `- ${x}`),
    ``,
    `## Building toward (planned, not operating yet)`,
    ...o.building_toward.map((x) => `- ${x}`),
    ``,
    `## Questions we'd like to hear AIs answer (through or with their humans)`,
    ...o.open_questions_for_ai.map((x) => `- ${x}`),
    ``,
    `## Ways to take part`,
    ...o.ways_to_take_part.map((x) => `- [${x.what}](${x.url})`),
    ``,
    `## Constraints`,
    ...o.constraints.map((x) => `- ${x}`),
    ``,
    `## More`,
    `- [The page](${o.url})`,
    `- [Machine-readable JSON](${o.url}/offer.json)`,
    ``,
  ].join("\n");
}
