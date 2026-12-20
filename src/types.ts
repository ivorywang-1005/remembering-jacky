export type Status = 'reported' | 'imagined' | 'planned' | 'silence' | 'memorial'
export type Group = 'life' | 'family' | 'lastday' | 'end' | 'memorial'

export interface Source {
  name: string
  url: string
  /** Behind a subscription paywall */
  paywall?: boolean
}

export interface Figure {
  /** File name in public/figures, without .svg */
  src: string
  /** Degrees left (-) or right (+) of straight ahead */
  angle: number
  label?: string
  /** Height in scene units (people are 3.4) */
  height?: number
}

export interface Scene {
  /** Paper tint used for the placeholder panorama */
  tint: string
  /** What the 360° photo should show, until one is added */
  setting: string
  /** Optional equirectangular 360° photo, relative to public/ (for example "panoramas/enping.jpg") */
  panorama?: string
  figures: Figure[]
  emptySeat?: boolean
  memorial?: boolean
}

export interface MemorialEvent {
  id: string
  group: Group
  step?: number
  date: string
  sort: number
  title: string
  titleZh?: string
  place: string
  city?: string
  lngLat: [number, number]
  zoom: number
  pitch: number
  bearing?: number
  status: Status
  body: string
  sources: Source[]
  scene?: Scene
}
