import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// Bundle MapLibre's worker with its shared chunk so it loads on any static host.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { inkStyle } from './mapStyle'
import type { MemorialEvent } from './types'

export interface MapHandle {
  flyTo: (ev: MemorialEvent, onArrive: () => void) => void
  overview: () => void
}

interface Props {
  events: MemorialEvent[]
  reducedMotion: boolean
  onSelect: (id: string) => void
}

maplibregl.setWorkerUrl(workerUrl)

// A small lit candle for each memorial.
const CANDLE = '<svg viewBox="0 0 14 24" width="14" height="24" aria-hidden="true"><ellipse cx="7" cy="6" rx="5.5" ry="6" fill="#F3C969" opacity="0.35"/><path d="M7 1.5C4.6 5.2 5 8.6 7 9.4C9 8.6 9.4 5.2 7 1.5Z" fill="#E7A93C"/><path d="M7 4.6C6.1 6.3 6.3 7.9 7 8.3C7.7 7.9 7.9 6.3 7 4.6Z" fill="#FFF3C4"/><line x1="7" y1="9" x2="7" y2="10.6" stroke="#1F1B16" stroke-width="0.8"/><rect x="3.6" y="10.4" width="6.8" height="12" rx="1.2" fill="#F6F1E6" stroke="#B4432E" stroke-width="1.2"/></svg>'


const OVERVIEW = { center: [-170, 24] as [number, number], zoom: 1.7, pitch: 0, bearing: 0 }
const ENPING: [number, number] = [112.31, 22.18]
const VENEZUELA: [number, number] = [-66.88 + 360, 10.49]
const NEW_YORK: [number, number] = [-73.99 + 360, 40.61]

// Quadratic curve between two points (longitudes already unwrapped across the Pacific).
function arc(a: [number, number], b: [number, number], c: [number, number], n = 64): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0]
    const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1]
    pts.push([x, y])
  }
  return pts
}

const MapView = forwardRef<MapHandle, Props>(function MapView({ events, reducedMotion, onSelect }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)

  useEffect(() => {
    if (!box.current) return
    const base = import.meta.env.BASE_URL
    const m = new maplibregl.Map({
      container: box.current,
      style: inkStyle(base),
      ...OVERVIEW,
      attributionControl: { compact: true },
      maxPitch: 75,
    })
    map.current = m

    m.on('load', () => {
      const route = [...arc(ENPING, VENEZUELA, [205, -18]), ...arc(VENEZUELA, NEW_YORK, [300, 26]).slice(1)]
      m.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route } } })
      m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#1F1B16', 'line-width': 1.4, 'line-opacity': 0.85 } })
      // The flight home he never took: New York to Guangdong, dotted.
      if (flightEv) {
        m.addSource('flight', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: flightPath } } })
        m.addLayer({ id: 'flight', type: 'line', source: 'flight', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#B4432E', 'line-width': 2.4, 'line-opacity': 0.9, 'line-dasharray': [0.1, 3] } })
        m.addLayer({ id: 'flight-hit', type: 'line', source: 'flight', paint: { 'line-color': '#000', 'line-width': 16, 'line-opacity': 0 } })
        m.on('click', 'flight-hit', () => onSelect(flightEv.id))
        m.on('mouseenter', 'flight-hit', () => { m.getCanvas().style.cursor = 'pointer' })
        m.on('mouseleave', 'flight-hit', () => { m.getCanvas().style.cursor = '' })
      }
    })
    const flightEv = events.find((e) => e.id === 'flight')
    const flightPath = arc(NEW_YORK, ENPING, [195, 62])
    if (flightEv) {
      const tag = document.createElement('button')
      tag.className = 'flight-tag'
      tag.innerHTML = `<span aria-hidden="true">✈</span> ${flightEv.title} <span class="ft-date">${flightEv.date}</span>`
      tag.setAttribute('aria-label', `${flightEv.title}, ${flightEv.place}, ${flightEv.date}`)
      tag.onclick = (e) => { e.stopPropagation(); onSelect(flightEv.id) }
      new maplibregl.Marker({ element: tag }).setLngLat(flightPath[Math.round(flightPath.length * 0.42)]).addTo(m)
    }

    // Markers: numbered seals for his life, small ink dots for memorials.
    const life = events.filter((e) => e.group === 'life')
    life.forEach((ev, i) => {
      const el = document.createElement('button')
      el.className = 'seal'
      el.textContent = String(i + 1)
      el.setAttribute('aria-label', `${ev.title}, ${ev.place}`)
      el.title = `${ev.date} · ${ev.place}`
      el.onclick = (e) => { e.stopPropagation(); onSelect(ev.id) }
      new maplibregl.Marker({ element: el }).setLngLat(ev.lngLat).addTo(m)
    })
    events.filter((e) => e.group === 'memorial' || e.id === 'm18').forEach((ev) => {
      const el = document.createElement('button')
      el.className = 'mem-candle'
      el.innerHTML = `<span class="mc-inner">${CANDLE}</span>`
      el.setAttribute('aria-label', `${ev.title}, ${ev.city}, ${ev.date}`)
      el.title = `${ev.date} · ${ev.city}`
      el.onclick = (e) => { e.stopPropagation(); onSelect(ev.id) }
      new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 2] }).setLngLat(ev.lngLat).addTo(m)
    })
    return () => m.remove()
  }, [events, onSelect])

  useImperativeHandle(ref, () => ({
    flyTo(ev, onArrive) {
      const m = map.current
      if (!m) return onArrive()
      // Arrive when the camera lands, or after a timeout if the map can't draw (no WebGL, tiles blocked).
      let done = false
      const arrive = () => { if (!done) { done = true; onArrive() } }
      m.stop()
      m.once('moveend', arrive)
      window.setTimeout(arrive, reducedMotion ? 300 : 5000)
      const target = { center: ev.lngLat, zoom: ev.zoom, pitch: ev.pitch, bearing: ev.bearing ?? 0 }
      if (reducedMotion) m.jumpTo(target)
      else m.flyTo({ ...target, duration: 4200, curve: 1.6, essential: true })
    },
    overview() {
      const m = map.current
      if (!m) return
      if (reducedMotion) m.jumpTo(OVERVIEW)
      else m.flyTo({ ...OVERVIEW, duration: 2600, essential: true })
    },
  }), [reducedMotion])

  return <div ref={box} className="map" role="region" aria-label="Map of Jacky's journey and the memorials" />
})

export default MapView
