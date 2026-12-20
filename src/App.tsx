import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import data from './data/events.json'
import MapView, { type MapHandle } from './MapView'
import GoogleMapView from './GoogleMapView'
import StreetViewScene from './StreetViewScene'
import PhotoGallery from './PhotoGallery'
import { loadPhotos } from './photos'
import { loadGoogle } from './google'
import type { MemorialEvent, Photo } from './types'

const SceneView = lazy(() => import('./SceneView'))
const EVENTS = data.events as MemorialEvent[]

type Phase = 'map' | 'flying' | 'scene'

const BADGE: Record<string, [string, string]> = {
  reported: ['Based on news reports', 'badge-reported'],
  imagined: ['Imagined · not documented', 'badge-imagined'],
  planned: ['Planned · never taken', 'badge-planned'],
  memorial: ['Memorial', 'badge-memorial'],
}

function useReducedMotion() {
  const [r, setR] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setR(q.matches)
    q.addEventListener('change', f)
    return () => q.removeEventListener('change', f)
  }, [])
  return r
}

export default function App() {
  const reduced = useReducedMotion()
  const mapRef = useRef<MapHandle>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('map')
  const [panel, setPanel] = useState(false)
  const [about, setAbout] = useState(false)
  // Google Maps when a key is configured and Google loads; otherwise the open ink-wash map.
  const [google, setGoogle] = useState<'loading' | 'yes' | 'no'>('loading')
  useEffect(() => {
    loadGoogle().then((ok) => setGoogle(ok ? 'yes' : 'no'))
    const fail = () => setGoogle('no')
    window.addEventListener('google-auth-failure', fail)
    return () => window.removeEventListener('google-auth-failure', fail)
  }, [])
  const [noCoverage, setNoCoverage] = useState<Record<string, boolean>>({})
  const markNoCoverage = useCallback(() => { if (activeIdRef.current) setNoCoverage((c) => ({ ...c, [activeIdRef.current!]: true })) }, [])
  const activeIdRef = useRef<string | null>(null)
  const active = useMemo(() => EVENTS.find((e) => e.id === activeId) ?? null, [activeId])
  const index = active ? EVENTS.indexOf(active) : -1

  // Memorials with freely licensed photos show them instead of Street View.
  const [photoState, setPhotoState] = useState<{ id: string; list: Photo[] | null }>({ id: '', list: null })
  useEffect(() => {
    if (!active?.photos?.length) return
    let alive = true
    setPhotoState({ id: active.id, list: null })
    loadPhotos(active).then((list) => alive && setPhotoState({ id: active.id, list }))
    return () => { alive = false }
  }, [active])
  const wantsPhotos = !!active?.photos?.length
  const photos = wantsPhotos && photoState.id === active?.id ? photoState.list : null
  const photosLoading = wantsPhotos && photos === null
  const gallery = !!photos && photos.length > 0

  const open = useCallback((id: string) => {
    const ev = EVENTS.find((e) => e.id === id)
    if (!ev) return
    setPanel(false)
    setActiveId(id)
    activeIdRef.current = id
    setPhase('flying')
    mapRef.current?.flyTo(ev, () => setPhase('scene'))
  }, [])

  const close = useCallback(() => {
    setPhase('map')
    setActiveId(null)
    mapRef.current?.overview()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!active) return
      if (e.key === 'Escape') close()
      if (gallery) return // the gallery handles the arrow keys itself
      if (e.key === 'ArrowRight' && index < EVENTS.length - 1) open(EVENTS[index + 1].id)
      if (e.key === 'ArrowLeft' && index > 0) open(EVENTS[index - 1].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, index, open, close, gallery])

  return (
    <div className={`app phase-${phase}`}>
      {google === 'yes' && <GoogleMapView ref={mapRef} events={EVENTS} reducedMotion={reduced} onSelect={open} />}
      {google === 'no' && <MapView ref={mapRef} events={EVENTS} reducedMotion={reduced} onSelect={open} />}

      <header className="wordmark">
        <div className="seal-mark" aria-hidden="true">梁杰财</div>
        <div>
          <h1>He just wanted to get home</h1>
          <p>Jacky Liang, 1984 – 2026 · 回家</p>
        </div>
      </header>
      <nav className="topnav">
        <button onClick={() => setAbout(true)}>About this map</button>
      </nav>

      <div className="edge" onMouseEnter={() => setPanel(true)}>
        <button className="edge-tab" onClick={() => setPanel(true)} aria-expanded={panel} aria-controls="journey">生平</button>
      </div>
      <JourneyPanel open={panel} onClose={() => setPanel(false)} onPick={open} activeId={activeId} />

      <Timeline onPick={open} activeId={activeId} />

      <AnimatePresence>
        {active && phase === 'scene' && (
          <motion.div
            key={active.id}
            className="scene"
            initial={reduced ? false : { opacity: 0, scale: 1.06, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={reduced ? undefined : { opacity: 0, transition: { duration: 0.35 } }}
            transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
          >
            {active.status === 'silence' ? (
              <Silence ev={active} />
            ) : photosLoading ? (
              <div className="scene-loading">Loading photos…</div>
            ) : gallery ? (
              <PhotoGallery
                ev={active}
                photos={photos!}
                onPrevMoment={index > 0 ? () => open(EVENTS[index - 1].id) : undefined}
                onNextMoment={index < EVENTS.length - 1 ? () => open(EVENTS[index + 1].id) : undefined}
              />
            ) : google === 'yes' && !noCoverage[active.id] ? (
              <StreetViewScene ev={active} onNoCoverage={markNoCoverage} />
            ) : (
              <Suspense fallback={<div className="scene-loading">Loading the scene…</div>}>
                <SceneView ev={active} />
              </Suspense>
            )}
            <SceneChrome
              ev={active}
              streetView={!gallery && !photosLoading && google === 'yes' && !noCoverage[active.id] && active.status !== 'silence'}
              photoCount={gallery ? photos!.length : photosLoading ? -1 : 0}
              onClose={close}
              onPrev={index > 0 ? () => open(EVENTS[index - 1].id) : undefined}
              onNext={index < EVENTS.length - 1 ? () => open(EVENTS[index + 1].id) : undefined}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}

function JourneyPanel({ open, onClose, onPick, activeId }: { open: boolean; onClose: () => void; onPick: (id: string) => void; activeId: string | null }) {
  const groups: [string, MemorialEvent[]][] = [
    ['His life', EVENTS.filter((e) => e.group === 'life')],
    ['Family', EVENTS.filter((e) => e.group === 'family')],
    ['November 25, 2026', EVENTS.filter((e) => e.group === 'lastday')],
    ['December 2026', EVENTS.filter((e) => e.group === 'end')],
  ]
  const memorials = EVENTS.filter((e) => e.group === 'memorial')
  return (
    <aside id="journey" className={`panel ${open ? 'open' : ''}`} onMouseLeave={onClose} aria-hidden={!open}>
      <h2>His journey <span lang="zh">生平</span></h2>
      {groups.map(([head, items]) => (
        <section key={head}>
          <h3>{head}</h3>
          {items.map((e) => (
            <button key={e.id} className={`prow ${e.status} ${activeId === e.id ? 'on' : ''}`} onClick={() => onPick(e.id)} tabIndex={open ? 0 : -1}>
              <span className="when">{e.group === 'lastday' ? (e.step ? `${e.step}` : '') : e.date}</span>
              <span className="what">{e.title}</span>
            </button>
          ))}
        </section>
      ))}
      <section>
        <h3>Memorials · Dec 5 – 20, 2026</h3>
        {memorials.map((e) => (
          <button key={e.id} className={`prow memorial ${activeId === e.id ? 'on' : ''}`} onClick={() => onPick(e.id)} tabIndex={open ? 0 : -1}>
            <span className="when">{e.date.replace(', 2026', '')}</span>
            <span className="what">{e.city}</span>
          </button>
        ))}
      </section>
    </aside>
  )
}

// Most of his life spans the first 80% of the line; Nov 25 – Dec 20, 2026 gets the last 20%, so the memorials can be told apart.
function pos(sort: number) {
  const split = 2026.85
  if (sort < split) return ((sort - 1984) / (split - 1984)) * 80
  return 80 + ((sort - split) / (2026.97 - split)) * 19
}

// A small picture for the timeline preview: the event's first free photo, or the first sketch in its scene.
const thumbCache = new Map<string, Promise<string | null>>()
function thumbFor(ev: MemorialEvent): Promise<string | null> {
  let t = thumbCache.get(ev.id)
  if (!t) {
    if (ev.photos?.length) t = loadPhotos(ev).then((p) => p[0]?.src ?? null)
    else if (ev.status !== 'silence' && ev.scene?.figures.length) t = Promise.resolve(`${import.meta.env.BASE_URL}figures/${ev.scene.figures[0].src}.svg`)
    else t = Promise.resolve(null)
    thumbCache.set(ev.id, t)
  }
  return t
}

const REACH = 90 // px around the pointer that the dock-like swell reaches

function Timeline({ onPick, activeId }: { onPick: (id: string) => void; activeId: string | null }) {
  const box = useRef<HTMLDivElement>(null)
  const [mouse, setMouse] = useState<number | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const [thumb, setThumb] = useState<{ id: string; src: string | null } | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const xs = useMemo(() => EVENTS.map((e) => (pos(e.sort) / 100) * width), [width])
  // The event nearest the pointer, if it is close enough to be the one you mean.
  const nearest = useMemo(() => {
    if (mouse === null) return -1
    let best = -1, bd = Infinity
    xs.forEach((x, i) => { const d = Math.abs(x - mouse); if (d < bd) { bd = d; best = i } })
    return bd <= 24 ? best : -1
  }, [mouse, xs])
  const shownIdx = nearest >= 0 ? nearest : focusId ? EVENTS.findIndex((e) => e.id === focusId) : -1
  const shown = shownIdx >= 0 ? EVENTS[shownIdx] : null

  useEffect(() => {
    if (!shown) return
    let alive = true
    thumbFor(shown).then((src) => alive && setThumb({ id: shown.id, src }))
    return () => { alive = false }
  }, [shown])

  const onMove = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect()
    setMouse(e.clientX - r.left)
  }

  const cardLeft = shown ? Math.min(Math.max(xs[shownIdx], 110), width - 110) : 0
  return (
    <div
      ref={box}
      className={`timeline ${mouse !== null ? 'docking' : ''}`}
      aria-label="Timeline"
      onMouseMove={onMove}
      onMouseLeave={() => setMouse(null)}
      onClick={(e) => { if (nearest >= 0 && e.target === e.currentTarget) onPick(EVENTS[nearest].id) }}
    >
      <div className="tl-line" />
      {EVENTS.map((e, i) => {
        // Dock-like swell: dots near the pointer grow and rise, the nearest most of all.
        const d = mouse === null ? Infinity : Math.abs(xs[i] - mouse)
        const k = Math.max(0, 1 - d / REACH)
        const swell = k * k * (3 - 2 * k)
        const lift = i === shownIdx ? 1 : swell
        return (
          <button
            key={e.id}
            className={`tl-dot ${e.status} ${e.group} ${activeId === e.id ? 'on' : ''} ${i === shownIdx ? 'pop' : ''}`}
            style={{ left: `${pos(e.sort)}%`, ['--s' as string]: (1 + lift * 1.6).toFixed(3), ['--y' as string]: `${(-lift * 10).toFixed(1)}px`, zIndex: i === shownIdx ? 3 : 1 }}
            onClick={(ev) => { ev.stopPropagation(); onPick(nearest >= 0 ? EVENTS[nearest].id : e.id) }}
            onFocus={() => setFocusId(e.id)}
            onBlur={() => setFocusId((f) => (f === e.id ? null : f))}
            aria-label={`${e.date}: ${e.title}`}
          />
        )
      })}
      {[['1984', 1984], ['2002', 2002], ['2015', 2015], ['2022', 2022], ['Nov 25', 2026.9], ['Dec 20', 2026.97]].map(([l, s]) => (
        <span key={l} className="tl-year" style={{ left: `${pos(s as number)}%` }}>{l}</span>
      ))}
      {shown && (
        <div className="tl-card" style={{ left: cardLeft }} aria-hidden="true">
          {thumb?.id === shown.id && thumb.src && (
            <img src={thumb.src} alt="" className={shown.photos?.length ? 'photo' : 'sketch'} />
          )}
          <span className="tl-c-date">{shown.date}{shown.city ? ` · ${shown.city}` : ''}</span>
          <strong>{shown.title}</strong>
        </div>
      )}
    </div>
  )
}

function SceneChrome({ ev, streetView, photoCount, onClose, onPrev, onNext }: { ev: MemorialEvent; streetView: boolean; photoCount: number; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const badge = BADGE[ev.status]
  const hasJacky = ev.scene?.figures.some((f) => f.src.startsWith('jacky'))
  const gallery = photoCount !== 0
  const dark = ev.status === 'silence'
  return (
    <>
      <div className={`chrome-top ${dark ? 'dark' : ''}`}>
        <button className="pill" onClick={onClose}>← Map</button>
        <div className="where">
          <span>{ev.group === 'lastday' && ev.step ? `November 25, 2026 · step ${ev.step} of 7` : ev.date}</span>
          <strong>{ev.place}</strong>
        </div>
      </div>
      {ev.scene && !gallery && streetView && <p className="pano-hint">Street View imagery from Google · sketches added · drag to look around</p>}
      {ev.scene && !gallery && !streetView && !ev.scene.panorama && (
        <p className="pano-hint">360° photo to come: {ev.scene.setting} · drag to look around</p>
      )}
      {!dark && (
        <article className="card">
          {badge && <span className={`badge ${badge[1]}`}>{badge[0]}</span>}
          <h2>{ev.title} {ev.titleZh && <span lang="zh">{ev.titleZh}</span>}</h2>
          <p>{ev.body}</p>
          {photoCount > 0 && (
            <p className="photo-note">{photoCount} freely licensed {photoCount === 1 ? 'photo' : 'photos'} from Wikimedia Commons · use ← → to look through {photoCount === 1 ? 'it' : 'them'}</p>
          )}
          {ev.scene?.memorial && photoCount === 0 && !ev.photos?.length && (
            <p className="photo-note">No freely licensed photos of this event yet.</p>
          )}
          {ev.sources.length > 0 && (
            <p className="sources">
              {ev.scene?.memorial ? 'Coverage: ' : 'Sources: '}
              {ev.sources.map((s, i) => (
                <span key={s.url + i}>{i > 0 && ' · '}<a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>{s.paywall && <span className="paywall"> (subscription)</span>}</span>
              ))}
            </p>
          )}
          {hasJacky && <p className="face-note">Jacky’s face is a placeholder until a portrait drawn from a family photo is ready.</p>}
        </article>
      )}
      <div className={`stepper ${dark ? 'dark' : ''} ${gallery ? 'small' : ''}`}>
        <button className="pill" onClick={onPrev} disabled={!onPrev} aria-label="Previous moment">{gallery ? '‹ Previous moment' : '←'}</button>
        <button className="pill" onClick={onNext} disabled={!onNext} aria-label="Next moment">{gallery ? 'Next moment ›' : '→'}</button>
      </div>
    </>
  )
}

function Silence({ ev }: { ev: MemorialEvent }) {
  return (
    <div className="silence-card">
      <svg width="40" height="64" viewBox="0 0 40 64" aria-hidden="true"><path d="M20 4C12 18 28 18 20 4Z" fill="#E7B65A" /><rect x="12" y="22" width="16" height="38" rx="2" fill="#EDE6DA" /></svg>
      <span className="s-date">{ev.date} · {ev.place}</span>
      <h2>{ev.title}</h2>
      <p>{ev.body}</p>
      <p className="s-src">Sources: {ev.sources.map((s, i) => <span key={s.url + i}>{i > 0 && ' · '}<a href={s.url} target="_blank" rel="noreferrer">{s.name}</a></span>)}</p>
    </div>
  )
}

function About({ onClose }: { onClose: () => void }) {
  return (
    <div className="about-backdrop" onClick={onClose}>
      <div className="about" role="dialog" aria-modal="true" aria-labelledby="about-h" onClick={(e) => e.stopPropagation()}>
        <h2 id="about-h">About this map</h2>
        <p>A community memorial for Jie Cai “Jacky” Liang (梁杰财), a chef from Enping, Guangdong, who was killed in New York in 2026. It follows his life from Enping to Venezuela to Brooklyn, and the vigils held after his death.</p>
        <ul>
          <li>Every reported fact links to its source. Scenes marked <em>Imagined · not documented</em> are illustrations of moments no one has reported.</li>
          <li>People are drawn as sketches. Jacky’s face is a placeholder until a portrait drawn from a photo his family chooses is ready. His son is never named or shown with a face.</li>
          <li>His hometown is shown at town level, and no home addresses appear.</li>
          <li>The attack and his death are told in words only, and the accused minors never appear.</li>
          <li>Memorial photos are freely licensed photos from Wikimedia Commons, each credited to its photographer with its license. Other photos and video are added only with permission from the people who took them.</li>
          <li>Where a memorial has no free photos yet, Street View imagery comes live from Google; only the sketches are added.</li>
        </ul>
        <p>Corrections, photos or memories: please open an issue in this project’s repository.</p>
        <button className="pill" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
