import { importLibrary, setOptions } from '@googlemaps/js-api-loader'

// The key comes from the build environment (a GitHub Actions secret, or .env.local when developing).
// It is never committed. Restrict it to this site's address in Google Cloud.
const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined

let ready: Promise<boolean> | null = null

/** Loads the Maps JavaScript API once. Resolves false if there is no key or Google can't be reached. */
export function loadGoogle(): Promise<boolean> {
  if (ready) return ready
  if (!KEY) return (ready = Promise.resolve(false))
  setOptions({ key: KEY, v: 'weekly' })
  ready = Promise.all([importLibrary('maps'), importLibrary('streetView'), importLibrary('geometry')])
    .then(() => true)
    .catch(() => false)
  // Google calls this when the key is rejected (wrong key, API not enabled, address not allowed).
  ;(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => window.dispatchEvent(new Event('google-auth-failure'))
  return ready
}

// Ink-wash styling for the Google base map: paper sea, washed land, faint roads, no business pins.
export const INK_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#E8E3D8' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#5E564E' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F7F4EE' }, { weight: 3 }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#F7F4EE' }] },
  { featureType: 'water', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#E3DED2' }] },
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#E0DACD' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#DAD5C6' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#D6CFC1' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#C9C1B1' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#7A7166' }] },
  { featureType: 'transit.line', elementType: 'geometry', stylers: [{ color: '#9C9384' }] },
  { featureType: 'transit.station', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#B5AC9C' }] },
  { featureType: 'administrative.country', elementType: 'labels.text.fill', stylers: [{ color: '#7A7166' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
]
