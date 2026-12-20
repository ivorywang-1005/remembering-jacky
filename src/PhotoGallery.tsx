import { useEffect, useState } from 'react'
import type { MemorialEvent, Photo } from './types'

interface Props {
  ev: MemorialEvent
  photos: Photo[]
  /** Arrow keys past the first or last photo move to the neighbouring moment */
  onPrevMoment?: () => void
  onNextMoment?: () => void
}

// Photos of one memorial, one at a time. ← → switch photos; past either end they move to the next moment.
export default function PhotoGallery({ ev, photos, onPrevMoment, onNextMoment }: Props) {
  const [i, setI] = useState(0)
  const [loaded, setLoaded] = useState<Record<number, boolean>>({})
  useEffect(() => { setI(0); setLoaded({}) }, [ev.id])

  const prev = () => (i > 0 ? setI(i - 1) : onPrevMoment?.())
  const next = () => (i < photos.length - 1 ? setI(i + 1) : onNextMoment?.())

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev() }
      if (e.key === 'ArrowRight') { e.preventDefault(); next() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Load the next photo early so the switch feels instant.
  useEffect(() => {
    const n = photos[i + 1]
    if (n) new Image().src = n.src
  }, [i, photos])

  const p = photos[i]
  if (!p) return null
  return (
    <div className="gallery" aria-roledescription="photo gallery" aria-label={`Photos of ${ev.title}`}>
      <figure className="g-frame">
        <img
          key={p.src}
          src={p.src}
          alt={p.caption}
          width={p.width}
          height={p.height}
          className={loaded[i] ? 'in' : ''}
          onLoad={() => setLoaded((l) => ({ ...l, [i]: true }))}
          decoding="async"
        />
        {!loaded[i] && <span className="g-wait">Loading photo…</span>}
      </figure>
      <button className="g-arrow g-left pill" onClick={prev} disabled={i === 0 && !onPrevMoment} aria-label={i === 0 ? 'Previous moment' : 'Previous photo'}>←</button>
      <button className="g-arrow g-right pill" onClick={next} disabled={i === photos.length - 1 && !onNextMoment} aria-label={i === photos.length - 1 ? 'Next moment' : 'Next photo'}>→</button>
      <figcaption className="g-caption" aria-live="polite">
        <span className="g-count">{i + 1} / {photos.length}</span>
        <span className="g-text">{p.caption}</span>
        <span className="g-credit">
          Photo: {p.author} ·{' '}
          {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer">{p.license}</a> : p.license} ·{' '}
          <a href={p.page} target="_blank" rel="noreferrer">Wikimedia Commons</a>
        </span>
      </figcaption>
    </div>
  )
}
