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
function htmlMarker(map: google.maps.Map, pos: google.maps.LatLngLiteral, el: HTMLElement) {
  class Pin extends google.maps.OverlayView {
    onAdd() { this.getPanes()!.overlayMouseTarget.appendChild(el) }
    draw() {
      const p = this.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(pos))
      if (p) { el.style.position = 'absolute'; el.style.left = `${p.x}px`; el.style.top = `${p.y}px`; el.style.transform = 'translate(-50%, -50%)' }
    }
    onRemove() { el.remove() }
  }
  const pin = new Pin()
  pin.setMap(map)
  return pin
}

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
      el.className = 'mem-dot'
      el.setAttribute('aria-label', `${ev.title}, ${ev.city}, ${ev.date}`)
      el.title = `${ev.date} · ${ev.city}`
      el.onclick = (e) => { e.stopPropagation(); onSelect(ev.id) }
      pins.push(htmlMarker(m, { lat: ev.lngLat[1], lng: ev.lngLat[0] }, el))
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
