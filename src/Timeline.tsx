import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { loadPhotos } from './photos'
import type { MemorialEvent } from './types'

// Most of his life spans the first 80% of the line; Nov 25 – Dec 20, 2026 gets the last 20%.
// Events on the same day get a small minimum gap, so the lens has room to pull them apart.
const SPLIT = 2026.85
const GAP = 0.32 // percent of the line
function layout(sorts: number[]): number[] {
  const p = sorts.map((s) => (s < SPLIT ? ((s - 1984) / (SPLIT - 1984)) * 80 : 80 + ((s - SPLIT) / (2026.97 - SPLIT)) * 19))
  for (let i = 1; i < p.length; i++) if (sorts[i] >= SPLIT) p[i] = Math.max(p[i], p[i - 1] + GAP)
  const last = p[p.length - 1]
  if (last > 99) for (let i = 0; i < p.length; i++) if (sorts[i] >= SPLIT) p[i] = 80 + ((p[i] - 80) * 19) / (last - 80)
  return p
}
// Where any date falls on that line, between the events around it.
function placeOf(sort: number, sorts: number[], p: number[]) {
  if (sort < SPLIT || !sorts.length) return ((sort - 1984) / (SPLIT - 1984)) * 80
  const anchors: [number, number][] = [[SPLIT, 80], ...sorts.map((s, i) => [s, p[i]] as [number, number]).filter(([s]) => s >= SPLIT)]
  for (let i = 1; i < anchors.length; i++) {
    const [s0, p0] = anchors[i - 1], [s1, p1] = anchors[i]
    if (sort <= s1) return s1 === s0 ? p1 : p0 + ((sort - s0) / (s1 - s0)) * (p1 - p0)
  }
  return Math.min(99, anchors[anchors.length - 1][1] + 0.5)
}

// Fisheye lens: within RADIUS px of the pointer the line stretches, up to (STRENGTH + 1)x at the pointer,
// so clustered December events spread apart; beyond RADIUS nothing moves.
const RADIUS = 220
const STRENGTH = 9
let lineWidth = 0 // the lens never pushes anything past either end of the line
function lens(x: number, m: number, k: number) {
  const d = x - m
  const r = Math.min(RADIUS, d < 0 ? m : lineWidth - m)
  if (r <= 0 || k <= 0) return x
  const t = Math.abs(d) / r
  if (t >= 1) return x
  return m + Math.sign(d) * r * (((k + 1) * t) / (k * t + 1))
}

const SPRING = { stiffness: 420, damping: 34, mass: 0.6 }

// A small picture for the preview: the event's first free photo, or the first sketch in its scene.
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

interface Props {
  events: MemorialEvent[]
  onPick: (id: string) => void
  activeId: string | null
}

export default function Timeline({ events, onPick, activeId }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const mouse = useMotionValue(-9999)
  const strength = useMotionValue(0)
  const k = useSpring(strength, { stiffness: 260, damping: 30 })
  const [hoverIdx, setHoverIdx] = useState(-1)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [thumb, setThumb] = useState<{ id: string; src: string | null } | null>(null)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  lineWidth = width
  const sorts = useMemo(() => events.map((e) => e.sort), [events])
  const ps = useMemo(() => layout(sorts), [sorts])
  const xs = useMemo(() => ps.map((p) => (p / 100) * width), [ps, width])

  const onMove = (e: React.MouseEvent) => {
    const m = e.clientX - box.current!.getBoundingClientRect().left
    mouse.set(m)
    if (!reduced) strength.set(STRENGTH)
    // The nearest event as it sits on the stretched line, if close enough to mean it.
    const kk = reduced ? 0 : STRENGTH
    let best = -1, bd = Infinity
    xs.forEach((x, i) => { const d = Math.abs(lens(x, m, kk) - m); if (d < bd) { bd = d; best = i } })
    setHoverIdx(bd <= 16 ? best : -1)
  }
  const onLeave = () => { strength.set(0); setHoverIdx(-1) }

  const shownIdx = hoverIdx >= 0 ? hoverIdx : focusId ? events.findIndex((e) => e.id === focusId) : -1
  const shown = shownIdx >= 0 ? events[shownIdx] : null

  useEffect(() => {
    if (!shown) return
    let alive = true
    thumbFor(shown).then((src) => alive && setThumb({ id: shown.id, src }))
    return () => { alive = false }
  }, [shown])

  const ticks: [string, number][] = [['1984', 1984], ['2002', 2002], ['2015', 2015], ['2022', 2022], ['Nov 25', 2026.9], ['Dec 5', 2026.945], ['Dec 12', 2026.952], ['Dec 20', 2026.97]]

  return (
    <div
      ref={box}
      className={`timeline ${hoverIdx >= 0 ? 'docking' : ''}`}
      aria-label="Timeline"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={() => { if (hoverIdx >= 0) onPick(events[hoverIdx].id) }}
    >
      <div className="tl-line" />
      {width > 0 && events.map((e, i) => (
        <Dot
          key={e.id}
          ev={e}
          x0={xs[i]}
          mouse={mouse}
          k={k}
          popped={i === shownIdx}
          on={activeId === e.id}
          onPick={() => onPick(hoverIdx >= 0 ? events[hoverIdx].id : e.id)}
          onFocus={() => setFocusId(e.id)}
          onBlur={() => setFocusId((f) => (f === e.id ? null : f))}
        />
      ))}
      {width > 0 && ticks.map(([label, s]) => (
        <Tick key={label} label={label} x0={(placeOf(s, sorts, ps) / 100) * width} mouse={mouse} k={k} minor={label.startsWith('Dec ') && label !== 'Dec 20'} />
      ))}
      <AnimatePresence>
        {shown && (
          <Card key="card" ev={shown} x0={xs[shownIdx]} mouse={mouse} k={k} width={width} thumb={thumb?.id === shown.id ? thumb.src : null} />
        )}
      </AnimatePresence>
    </div>
  )
}

function useLensX(x0: number, mouse: MotionValue<number>, k: MotionValue<number>) {
  const target = useTransform(() => lens(x0, mouse.get(), k.get()))
  return useSpring(target, SPRING)
}

function Dot({ ev, x0, mouse, k, popped, on, onPick, onFocus, onBlur }: {
  ev: MemorialEvent; x0: number; mouse: MotionValue<number>; k: MotionValue<number>; popped: boolean; on: boolean
  onPick: () => void; onFocus: () => void; onBlur: () => void
}) {
  const x = useLensX(x0, mouse, k)
  // Dots near the pointer also grow a little, like the dock.
  const near = useTransform(() => {
    const t = Math.min(1, Math.abs(x0 - mouse.get()) / (RADIUS * 0.35))
    return (1 - t) * (k.get() / STRENGTH)
  })
  const scale = useSpring(useTransform(near, (n) => 1 + n * 0.8 + (popped ? 1.2 : 0)), SPRING)
  const y = useSpring(useTransform(near, (n) => -n * 3 - (popped ? 8 : 0)), SPRING)
  return (
    <motion.button
      className={`tl-dot ${ev.status} ${ev.group} ${on ? 'on' : ''} ${popped ? 'pop' : ''}`}
      style={{ x, zIndex: popped ? 3 : 1 }}
      onClick={(e) => { e.stopPropagation(); onPick() }}
      onFocus={onFocus}
      onBlur={onBlur}
      aria-label={`${ev.date}: ${ev.title}`}
    >
      <motion.span className="tl-pip" style={{ scale, y }} />
    </motion.button>
  )
}

function Tick({ label, x0, mouse, k, minor }: { label: string; x0: number; mouse: MotionValue<number>; k: MotionValue<number>; minor: boolean }) {
  const x = useLensX(x0, mouse, k)
  // The in-between December dates only show while the lens is open around them.
  const opacity = useTransform(() => (!minor ? 1 : Math.max(0, 1 - Math.abs(x0 - mouse.get()) / (RADIUS * 0.45)) * (k.get() / STRENGTH) * 1.8))
  return <motion.span className={`tl-year ${minor ? 'minor' : ''}`} style={{ x, opacity }}><span>{label}</span></motion.span>
}

function Card({ ev, x0, mouse, k, width, thumb }: { ev: MemorialEvent; x0: number; mouse: MotionValue<number>; k: MotionValue<number>; width: number; thumb: string | null }) {
  const target = useTransform(() => Math.min(Math.max(lens(x0, mouse.get(), k.get()), 110), width - 110))
  const x = useSpring(target, SPRING)
  return (
    <motion.div
      className="tl-card"
      style={{ x }}
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      aria-hidden="true"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={ev.id} className="tl-card-body" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
          {thumb && <img src={thumb} alt="" className={ev.photos?.length ? 'photo' : 'sketch'} />}
          <span className="tl-c-date">{ev.date}{ev.city ? ` · ${ev.city}` : ''}</span>
          <strong>{ev.title}</strong>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}
