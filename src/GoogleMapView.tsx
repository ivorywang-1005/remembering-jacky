import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { INK_STYLES } from './google'
import type { MapHandle } from './MapView'
import type { MemorialEvent } from './types'

interface Props {
  events: MemorialEvent[]
  reducedMotion: boolean
  onSelect: (id: string) => void
}

const OVERVIEW = { center: { lat: 24, lng: -170 }, zoom: 3 }
const ENPING = { lat: 22.18, lng: 112.31 }
const VENEZUELA = { lat: 10.49, lng: -66.88 }
const NEW_YORK = { lat: 40.61, lng: -73.99 }

function arc(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral, c: google.maps.LatLngLiteral, n = 64) {
  const unwrap = (l: number) => (l < 0 ? l + 360 : l)
  const pts: google.maps.LatLngLiteral[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const lng = (1 - t) ** 2 * unwrap(a.lng) + 2 * (1 - t) * t * unwrap(c.lng) + t ** 2 * unwrap(b.lng)
    const lat = (1 - t) ** 2 * a.lat + 2 * (1 - t) * t * c.lat + t ** 2 * b.lat
    pts.push({ lat, lng: lng > 180 ? lng - 360 : lng })
  }
  return pts
}

// An accessible HTML button pinned to the map (classic Markers can't be buttons).
function htmlMarker(map: google.maps.Map, pos: google.maps.LatLngLiteral, el: HTMLElement, anchor = 'translate(-50%, -50%)') {
  class Pin extends google.maps.OverlayView {
    onAdd() { this.getPanes()!.overlayMouseTarget.appendChild(el) }
    draw() {
      const p = this.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(pos))
      if (p) { el.style.position = 'absolute'; el.style.left = `${p.x}px`; el.style.top = `${p.y}px`; el.style.transform = anchor }
    }
    onRemove() { el.remove() }
  }
  const pin = new Pin()
  pin.setMap(map)
  return pin
}

// A small lit candle for each memorial.
const CANDLE = '<svg viewBox="0 0 14 24" width="14" height="24" aria-hidden="true"><ellipse cx="7" cy="6" rx="5.5" ry="6" fill="#F3C969" opacity="0.35"/><path d="M7 1.5C4.6 5.2 5 8.6 7 9.4C9 8.6 9.4 5.2 7 1.5Z" fill="#E7A93C"/><path d="M7 4.6C6.1 6.3 6.3 7.9 7 8.3C7.7 7.9 7.9 6.3 7 4.6Z" fill="#FFF3C4"/><line x1="7" y1="9" x2="7" y2="10.6" stroke="#1F1B16" stroke-width="0.8"/><rect x="3.6" y="10.4" width="6.8" height="12" rx="1.2" fill="#F6F1E6" stroke="#B4432E" stroke-width="1.2"/></svg>'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const GoogleMapView = forwardRef<MapHandle, Props>(function GoogleMapView({ events, reducedMotion, onSelect }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const flight = useRef(0)

  useEffect(() => {
    if (!box.current) return
    const m = new google.maps.Map(box.current, {
      ...OVERVIEW,
      styles: INK_STYLES,
      backgroundColor: '#F7F4EE',
      disableDefaultUI: true,
      zoomControl: true,
      gestureHandling: 'greedy',
      clickableIcons: false,
      minZoom: 2,
    })
    map.current = m
    const lines: google.maps.Polyline[] = []
    new google.maps.Polyline({
      map: m,
      path: [...arc(ENPING, VENEZUELA, { lat: -18, lng: -155 }), ...arc(VENEZUELA, NEW_YORK, { lat: 26, lng: -60 }).slice(1)],
      strokeColor: '#1F1B16',
      strokeOpacity: 0.85,
      strokeWeight: 1.4,
      clickable: false,
    })
    const pins: google.maps.OverlayView[] = []

    // The flight home he never took: New York to Guangdong, dotted, across the North Pacific.
    const flightEv = events.find((e) => e.id === 'flight')
    if (flightEv) {
      const path = arc(NEW_YORK, ENPING, { lat: 62, lng: -165 })
      const dotted = new google.maps.Polyline({
        map: m,
        path,
        strokeOpacity: 0,
        icons: [{ icon: { path: google.maps.SymbolPath.CIRCLE, scale: 1.6, fillColor: '#B4432E', fillOpacity: 0.9, strokeOpacity: 0 }, offset: '0', repeat: '9px' }],
        clickable: true,
        zIndex: 2,
      })
      dotted.addListener('click', () => onSelect(flightEv.id))
      // A wide invisible line under the dots so they are easy to click.
      const hit = new google.maps.Polyline({ map: m, path, strokeOpacity: 0, strokeWeight: 16, clickable: true, zIndex: 1 })
      hit.addListener('click', () => onSelect(flightEv.id))
      const tag = document.createElement('button')
      tag.className = 'flight-tag'
      tag.innerHTML = `<span aria-hidden="true">✈</span> ${flightEv.title} <span class="ft-date">${flightEv.date}</span>`
      tag.setAttribute('aria-label', `${flightEv.title}, ${flightEv.place}, ${flightEv.date}`)
      tag.onclick = (e) => { e.stopPropagation(); onSelect(flightEv.id) }
      pins.push(htmlMarker(m, path[Math.round(path.length * 0.42)], tag))
      lines.push(dotted, hit)
    }
    events.filter((e) => e.group === 'life').forEach((ev, i) => {
      const el = document.createElement('button')
      el.className = 'seal'
      el.textContent = String(i + 1)
      el.setAttribute('aria-label', `${ev.title}, ${ev.place}`)
      el.title = `${ev.date} · ${ev.place}`
      el.onclick = (e) => { e.stopPropagation(); onSelect(ev.id) }
      pins.push(htmlMarker(m, { lat: ev.lngLat[1], lng: ev.lngLat[0] }, el))
    })
    events.filter((e) => e.group === 'memorial' || e.id === 'm18').forEach((ev) => {
      const el = document.createElement('button')
      el.className = 'mem-candle'
      el.innerHTML = `<span class="mc-inner">${CANDLE}</span>`
      el.setAttribute('aria-label', `${ev.title}, ${ev.city}, ${ev.date}`)
      el.title = `${ev.date} · ${ev.city}`
      el.onclick = (e) => { e.stopPropagation(); onSelect(ev.id) }
      pins.push(htmlMarker(m, { lat: ev.lngLat[1], lng: ev.lngLat[0] }, el, 'translate(-50%, -92%)'))
    })
    return () => { pins.forEach((p) => p.setMap(null)); lines.forEach((l) => l.setMap(null)) }
  }, [events, onSelect])

  useImperativeHandle(ref, () => ({
    // Zoom out, glide across, then zoom in step by step: Google's raster map has no flyTo.
    async flyTo(ev, onArrive) {
      const m = map.current
      if (!m) return onArrive()
      const id = ++flight.current
      const target = { lat: ev.lngLat[1], lng: ev.lngLat[0] }
      const zoom = Math.min(19, Math.round(ev.zoom + 1)) // event zooms are MapLibre levels, one shallower than Google's
      if (reducedMotion) { m.setCenter(target); m.setZoom(zoom); return onArrive() }
      const far = google.maps.geometry.spherical.computeDistanceBetween(m.getCenter()!, target) > 300_000
      if (far) {
        while ((m.getZoom() ?? 3) > 4) { m.setZoom((m.getZoom() ?? 3) - 1); await sleep(140); if (id !== flight.current) return }
      }
      m.panTo(target)
      await sleep(far ? 900 : 400)
      while ((m.getZoom() ?? 3) < zoom) {
        if (id !== flight.current) return
        m.setZoom((m.getZoom() ?? 3) + 1)
        await sleep(170)
      }
      await sleep(250)
      if (id === flight.current) onArrive()
    },
    overview() {
      flight.current++
      const m = map.current
      if (!m) return
      m.setZoom(OVERVIEW.zoom)
      m.panTo(OVERVIEW.center)
    },
  }), [reducedMotion])

  return <div ref={box} className="map" role="region" aria-label="Map of Jacky's journey and the memorials" />
})

export default GoogleMapView
