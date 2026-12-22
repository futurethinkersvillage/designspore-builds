/**
 * What the resort sells online, in the order guests see it.
 *
 * Prices and availability are NOT here. They come live from the reservation
 * system (lib/booking/checkfront.ts), so the two can never disagree.
 * `item` / `options[].item` are the Checkfront product ids.
 */
export interface StayOption { item: number; name: string; note: string }

export interface Category {
  slug: string
  name: string
  kind: 'rv' | 'tent' | 'lodging'
  blurb: string
  photo: string
  photoAlt: string
  facts: string[]
  /** Guests aged 12 or older. */
  maxGuests: number
  options: StayOption[]
  /** Numbered sites the guest can ask for. Empty = we choose the spot. */
  sites: number[]
}

export const CATEGORIES: Category[] = [
  {
    slug: 'creekside-rv', name: 'Creekside RV Sites', kind: 'rv',
    blurb: 'Back in beside the creek and fall asleep to the sound of the water.',
    photo: '/images/20210731_180321-scaled.jpg', photoAlt: 'A fifth wheel parked beside the creek',
    facts: ['30-amp power', 'Water', 'Free sani-dump', 'WIFI'], maxGuests: 6,
    options: [{ item: 1, name: 'Creekside RV site', note: '' }],
    sites: [3, 4, 5, 6, 7, 8, 9, 10, ...range(101, 120)],
  },
  {
    slug: 'full-service-rv', name: 'Full Service RV Sites', kind: 'rv',
    blurb: 'Our longest sites, with sewer at the pad. Set back from the creek.',
    photo: '/images/full-service-trailer.jpg', photoAlt: 'A trailer on a full service site beside tall trees',
    facts: ['30-amp power', 'Water', 'Sewer', 'WIFI'], maxGuests: 6,
    options: [{ item: 2, name: 'Full service RV site', note: '' }],
    sites: [122, 123, 124, 125, 127],
  },
  {
    slug: 'small-rv', name: 'Small RV Sites', kind: 'rv',
    blurb: 'For RVs under 25 ft, tent trailers and truck campers. Sites 1 and 2 are on the creek with 15-amp power.',
    photo: '/images/stay-small-rv.jpg', photoAlt: 'A small motorhome and a trailer among tall spruce trees',
    facts: ['Under 25 ft', 'Power', 'Water', 'Free sani-dump'], maxGuests: 6,
    options: [{ item: 140, name: 'Small RV site', note: '' }],
    sites: [1, 2, 121, 128],
  },
  {
    slug: 'rv-camping', name: 'Field RV Sites', kind: 'rv',
    blurb: 'Open grass for self-contained RVs, next to the horse corrals. No hookups. A water tap is beside the washrooms.',
    photo: '/images/stay-field.jpg', photoAlt: 'Campers, trucks and a tent parked on the open field',
    facts: ['No hookups', 'Shared water tap'], maxGuests: 6,
    options: [{ item: 13, name: 'Field RV site', note: '' }], sites: [],
  },
  {
    slug: 'tenting', name: 'Tent Sites', kind: 'tent',
    blurb: 'Most tent sites are beside the lake or the creek. Choose a roof over your table, or power and water at your site.',
    photo: '/images/PXL_20250604_163055857-EDIT-scaled.jpg', photoAlt: 'A tent pitched on the grass under the trees',
    facts: ['Fire pits', 'Showers and washrooms', 'Coin laundry'], maxGuests: 6,
    options: [
      { item: 60, name: 'Regular tent site', note: 'No power.' },
      { item: 3, name: 'Covered tent site', note: 'A roof keeps the rain off. No power.' },
      { item: 131, name: 'Creekside tent site with power', note: 'A power plug and a water tap at your site.' },
    ],
    sites: [],
  },
  {
    slug: 'glamping-dome', name: 'Glamping Dome', kind: 'lodging',
    blurb: 'A queen bed, a clear wall that faces the trees, and your own fire pit. For two adults. No pets.',
    photo: '/images/stay-dome-dusk.jpg', photoAlt: 'The glamping dome on its deck under a pink evening sky',
    facts: ['Queen bed', 'Power', 'Private fire pit', 'Two adults'], maxGuests: 2,
    options: [{ item: 132, name: 'Glamping dome', note: '' }], sites: [],
  },
  {
    slug: 'sleeping-cabins', name: 'Sleeping Cabins', kind: 'lodging',
    blurb: 'Small wooden cabins near the creek, with a double and a single sleeping platform. Bring your own bedding and mattress.',
    photo: '/images/cabin-table-umbrella.jpg', photoAlt: 'A red sleeping cabin with a picnic table, an umbrella and two chairs',
    facts: ['Power and lights', 'Double + single platform', 'Picnic table'], maxGuests: 4,
    options: [{ item: 12, name: 'Sleeping cabin', note: '' }], sites: [],
  },
  {
    slug: 'trailer', name: 'Fifth Wheel Camper', kind: 'lodging',
    blurb: "You don't need your own RV. Stay in ours, with a kitchen, a bathroom, bedding and a private fire pit.",
    photo: '/images/stay-trailer.jpg', photoAlt: 'The made-up queen bed in the fifth wheel',
    facts: ['Queen bed', 'Kitchen', 'Bathroom', 'WIFI'], maxGuests: 2,
    options: [{ item: 127, name: 'Fifth wheel camper', note: '' }], sites: [],
  },
  {
    slug: 'horse-corrals', name: 'Horse Corral + RV Site', kind: 'rv',
    blurb: 'A field RV site for two people and a corral for one horse. Add more horses when you reserve.',
    photo: '/images/stay-corral.jpg', photoAlt: 'Horses grazing in the field in front of parked trailers',
    facts: ['Corral for one horse', 'No hookups'], maxGuests: 6,
    options: [{ item: 54, name: 'Horse corral with RV site', note: '' }], sites: [],
  },
]

export interface Extra { item: number; name: string; note: string; per: 'each' | 'person' }

/** Guests can reserve these online, with their stay. */
export const BOOKABLE_EXTRAS: { group: string; items: Extra[] }[] = [
  { group: 'Sauna', items: [
    { item: 139, name: 'Private sauna session', note: 'Wood-fired, by the creek. Up to 8 people. You choose the time.', per: 'each' },
  ] },
  { group: 'Golf', items: [
    { item: 18, name: '9 holes', note: '', per: 'person' },
    { item: 19, name: '18 holes', note: '', per: 'person' },
    { item: 17, name: 'Golf cart, 9 holes', note: 'Seats two.', per: 'each' },
    { item: 57, name: 'Golf cart, 18 holes', note: 'Seats two.', per: 'each' },
    { item: 126, name: 'Disc golf game', note: '', per: 'person' },
  ] },
]
/** Sold at the office only. Shown for information. */
export const OFFICE_EXTRAS: { item: number; name: string }[] = [
  { item: 20, name: 'Firewood bundle' },
  { item: 66, name: 'Bag of ice' },
  { item: 130, name: 'Laundry, per load' },
]

/** Extra guest aged 12+, per night. The base price covers two. Checked 2026-12-22. */
export function extraGuestFee(slug: string): number {
  return slug === 'sleeping-cabins' ? 15 : 5
}
/** Dogs on RV and tent sites, extra horses at the corrals. Per animal, per night. */
export const ANIMAL_FEE = 5
export function animalLimits(slug: string): { pets: number; horses: number } {
  const kind = findCategory(slug)?.kind
  return { pets: kind === 'rv' || kind === 'tent' ? 2 : 0, horses: slug === 'horse-corrals' ? 4 : 0 }
}
export const INCLUDED_GUESTS = 2
export const GST = 0.05

export const allExtras = () => BOOKABLE_EXTRAS.flatMap(g => g.items)
export const findCategory = (slug: string) => CATEGORIES.find(c => c.slug === slug) ?? null

function range(a: number, b: number) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
