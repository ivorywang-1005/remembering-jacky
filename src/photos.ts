import type { MemorialEvent, Photo, PhotoSource } from './types'

// Photos come from Wikimedia Commons, where every file is freely licensed.
// At deploy time scripts/fetch-photos.mjs saves copies into public/photos with a manifest;
// if an event is missing from the manifest (for example in local development), the same list is fetched live.

const API = 'https://commons.wikimedia.org/w/api.php'
const WIDTH = 1600

interface Manifest { events: Record<string, Photo[]> }
let manifest: Promise<Manifest | null> | null = null
const cache = new Map<string, Promise<Photo[]>>()

function loadManifest() {
  manifest ??= fetch(`${import.meta.env.BASE_URL}photos/manifest.json`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
  return manifest
}

export function loadPhotos(ev: MemorialEvent): Promise<Photo[]> {
  if (!ev.photos?.length) return Promise.resolve([])
  let p = cache.get(ev.id)
  if (!p) {
    p = loadManifest().then((m) => {
      const saved = m?.events[ev.id]
      if (saved?.length) return saved.map((x) => ({ ...x, src: x.src.startsWith('http') ? x.src : `${import.meta.env.BASE_URL}${x.src}` }))
      return fetchLive(ev.photos!)
    }).catch(() => [])
    cache.set(ev.id, p)
  }
  return p
}

const strip = (html = '') => {
  const d = document.createElement('div')
  d.innerHTML = html
  return (d.textContent ?? '').replace(/\s+/g, ' ').trim()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Page = any

async function query(params: Record<string, string>): Promise<Page[]> {
  const pages = new Map<string, Page>()
  let cont: Record<string, string> = {}
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*',
      prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: String(WIDTH),
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription|UsageTerms',
      ...params, ...cont,
    })
    const r = await fetch(`${API}?${q}`)
    const j = await r.json()
    // A page can come back in several batches; keep the copy that has its image info.
    for (const pg of j.query?.pages ?? []) if (pg.imageinfo || !pages.has(pg.title)) pages.set(pg.title, pg)
    if (!j.continue) break
    cont = j.continue
  }
  return [...pages.values()]
}

export function toPhoto(p: Page): Photo | null {
  const ii = p.imageinfo?.[0]
  if (!ii || !/\.(jpe?g|png|webp)$/i.test(p.title)) return null
  const m = ii.extmetadata ?? {}
  const name = p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '')
  return {
    title: p.title,
    src: ii.thumburl ?? ii.url,
    width: ii.thumbwidth ?? ii.width,
    height: ii.thumbheight ?? ii.height,
    author: strip(m.Artist?.value) || 'Unknown',
    license: strip(m.LicenseShortName?.value) || strip(m.UsageTerms?.value) || 'See file page',
    licenseUrl: m.LicenseUrl?.value,
    caption: strip(m.ImageDescription?.value) || name,
    page: ii.descriptionurl,
  }
}

export function pick(sources: PhotoSource[], bySource: Page[][]): Page[] {
  const seen = new Set<string>()
  const out: Page[] = []
  sources.forEach((s, i) => {
    const inc = s.include ? new RegExp(s.include) : null
    const exc = s.exclude ? new RegExp(s.exclude) : null
    const pages = [...bySource[i]].sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }))
    for (const p of pages) {
      if (seen.has(p.title) || (inc && !inc.test(p.title)) || (exc && exc.test(p.title))) continue
      seen.add(p.title)
      out.push(p)
    }
  })
  return out
}

async function fetchLive(sources: PhotoSource[]): Promise<Photo[]> {
  const bySource = await Promise.all(sources.map((s) =>
    s.category
      ? query({ generator: 'categorymembers', gcmtitle: `Category:${s.category}`, gcmtype: 'file', gcmlimit: '50' })
      : query({ titles: (s.files ?? []).join('|') }),
  ))
  return pick(sources, bySource).map(toPhoto).filter((x): x is Photo => !!x)
}
