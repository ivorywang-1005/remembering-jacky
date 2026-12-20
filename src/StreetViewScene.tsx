import { useEffect, useRef } from 'react'
import type { MemorialEvent } from './types'

interface Props {
  ev: MemorialEvent
  /** Called when there is no Street View near this place, so the ink-wash scene is shown instead */
  onNoCoverage: () => void
}

const DISTANCE = 7 // metres from the camera to the sketched figures

// Google Street View with our sketches pinned into the panorama. The imagery itself is never altered or saved.
export default function StreetViewScene({ ev, onNoCoverage }: Props) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!box.current) return
    let alive = true
    const markers: google.maps.Marker[] = []
    const base = import.meta.env.BASE_URL
    new google.maps.StreetViewService().getPanorama(
      {
        location: { lat: ev.lngLat[1], lng: ev.lngLat[0] },
        radius: 80,
        preference: google.maps.StreetViewPreference.NEAREST,
        sources: [google.maps.StreetViewSource.OUTDOOR],
      },
      (data, status) => {
        if (!alive) return
        if (status !== google.maps.StreetViewStatus.OK || !data?.location?.latLng) return onNoCoverage()
        const heading = ev.bearing ?? 0
        const pano = new google.maps.StreetViewPanorama(box.current!, {
          pano: data.location.pano,
          pov: { heading, pitch: 0 },
          zoom: 0,
          addressControl: false,
          fullscreenControl: false,
          motionTracking: false,
          motionTrackingControl: false,
          showRoadLabels: false,
          panControl: false,
          enableCloseButton: false,
        })
        const here = data.location.latLng
        ev.scene?.figures.forEach((f) => {
          const pos = google.maps.geometry.spherical.computeOffset(here, DISTANCE, heading + f.angle)
          const h = Math.round(140 * ((f.height ?? 3.4) / 3.4))
          markers.push(new google.maps.Marker({
            map: pano,
            position: pos,
            clickable: false,
            title: f.label,
            icon: { url: `${base}figures/${f.src}.svg`, scaledSize: new google.maps.Size(h * (360 / 420), h), anchor: new google.maps.Point((h * (360 / 420)) / 2, h) },
          }))
        })
      },
    )
    return () => { alive = false; markers.forEach((m) => m.setMap(null)) }
  }, [ev, onNoCoverage])

  return <div ref={box} className="streetview" aria-label={`Street View of ${ev.place}, with sketched figures added`} />
}
