/** Shared booking types. The journey is category first, specific site second. */

export type EquipmentType =
  | 'van' | 'truck-camper' | 'pop-up' | 'travel-trailer' | 'fifth-wheel' | 'motorhome'
export type SlideOuts = 'none' | 'driver' | 'passenger' | 'both'

export interface Equipment {
  type: EquipmentType | null
  lengthFt: number | null
  slideOuts: SlideOuts
}

export const EQUIPMENT_LABELS: Record<EquipmentType, string> = {
  van: 'Van or car camper',
  'truck-camper': 'Truck camper',
  'pop-up': 'Pop-up trailer',
  'travel-trailer': 'Travel trailer',
  'fifth-wheel': 'Fifth wheel',
  motorhome: 'Motorhome',
}

export const SLIDE_LABELS: Record<SlideOuts, string> = {
  none: 'None', driver: 'Driver side', passenger: 'Passenger side', both: 'Both sides',
}

/** Polygon data for the site map, in pixel space of the aerial photo. */
export interface MapSite {
  site_number: number
  label: string
  max_rv_length_ft: number | null
  width_ft: number | null
  polygon: [number, number][]
  centroid_px: [number, number]
}
export interface SiteMapData {
  geo: { zoom: number; tile_origin: [number, number] }
  image: { width: number; height: number; full: string }
  sites: MapSite[]
}

/** One numbered site as the page needs it. `maxLengthFt` null = not measured. */
export interface SiteRow {
  number: number
  maxLengthFt: number | null
  widthFt: number | null
  free: boolean
  nightly: number | null
}

export type SiteState = 'available' | 'no-fit' | 'taken' | 'selected'

/** What Checkfront says about one product for the chosen dates. */
export interface LiveItem {
  status: 'open' | 'full' | 'closed'
  left: number | null
  /** Average price per night over the stay. */
  nightly: number
  /** Price of one, for things that are not sold by the night. */
  each: number
}

export interface Trip {
  from: string | null
  to: string | null
  guests: number
  nights: number
}
