// Saves the freely licensed memorial photos from Wikimedia Commons into public/photos,
// with a manifest of captions and credits. Runs at deploy time (see .github/workflows/deploy.yml).
// Which photos belong to which event is set by each event's "photos" list in src/data/events.json.
//
//   node scripts/fetch-photos.mjs
//
// If Commons can't be reached, the site still works: it then loads the same photos live from Commons.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const API = 'https://commons.wikimedia.org/w/api.php'
const WIDTH = 1600
const UA = 'RememberingJacky/1.0 (https://github.com/ivorywang-1005/remembering-jacky; memorial map)'

const strip = (html = '') =>
  String(html).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function run({ fetchImpl = fetch, outDir = join(ROOT, 'public', 'photos'), log = console.log } = {}) {
  const get = async (url, tries = 4) => {
    for (let t = 1; ; t++) {
      const r = await fetchImpl(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
      if (r.ok) return r
      if (t >= tries || (r.status !== 429 && r.status < 500)) throw new Error(`${r.status} for ${url}`)
      await sleep(2000 * t)
    }
  }

  async function query(params) {
    const pages = new Map()
    let cont = {}
    for (let i = 0; i < 20; i++) {
      const q = new URLSearchParams({
        action: 'query', format: 'json', formatversion: '2',
        prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: String(WIDTH),
        iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription|UsageTerms',
        ...params, ...cont,
      })
      const j = await (await get(`${API}?${q}`)).json()
      for (const pg of j.query?.pages ?? []) if (pg.imageinfo || !pages.has(pg.title)) pages.set(pg.title, pg)
      if (!j.continue) break
      cont = j.continue
    }
    return [...pages.values()]
  }

  function pick(sources, bySource) {
    const seen = new Set()
    const out = []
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

  const data = JSON.parse(await readFile(join(ROOT, 'src', 'data', 'events.json'), 'utf8'))
  const manifest = { generated: new Date().toISOString(), source: 'Wikimedia Commons', events: {} }
  let saved = 0

  for (const ev of data.events) {
    if (!ev.photos?.length) continue
    const bySource = []
    for (const s of ev.photos) {
      bySource.push(s.category
        ? await query({ generator: 'categorymembers', gcmtitle: `Category:${s.category}`, gcmtype: 'file', gcmlimit: '50' })
        : await query({ titles: (s.files ?? []).join('|') }))
    }
    const list = []
    for (const p of pick(ev.photos, bySource)) {
      const ii = p.imageinfo?.[0]
      if (!ii || !/\.(jpe?g|png|webp)$/i.test(p.title)) continue
      const m = ii.extmetadata ?? {}
      const remote = ii.thumburl ?? ii.url
      const ext = (remote.match(/\.(jpe?g|png|webp)(?:$|\?)/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg')
      const file = `photos/${ev.id}/${String(list.length + 1).padStart(3, '0')}.${ext}`
      let src = file
      try {
        const buf = Buffer.from(await (await get(remote)).arrayBuffer())
        await mkdir(join(outDir, ev.id), { recursive: true })
        await writeFile(join(outDir, '..', file), buf)
        saved++
        await sleep(150)
      } catch (e) {
        log(`  could not save ${p.title}: ${e.message}; linking to Commons instead`)
        src = remote
      }
      list.push({
        title: p.title,
        src,
        width: ii.thumbwidth ?? ii.width,
        height: ii.thumbheight ?? ii.height,
        author: strip(m.Artist?.value) || 'Unknown',
        license: strip(m.LicenseShortName?.value) || strip(m.UsageTerms?.value) || 'See file page',
        licenseUrl: m.LicenseUrl?.value,
        caption: strip(m.ImageDescription?.value) || p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
        page: ii.descriptionurl,
      })
    }
    manifest.events[ev.id] = list
    log(`${ev.id} ${ev.title}: ${list.length} photos`)
  }

  await mkdir(outDir, { recursive: true })
  await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1))
  // A plain list of every photo and its credit, for anyone reusing them.
  const lines = ['# Photo credits', '', 'All photos are from Wikimedia Commons under the licenses shown.', '']
  for (const ev of data.events) {
    const list = manifest.events[ev.id]
    if (!list?.length) continue
    lines.push(`## ${ev.date} · ${ev.title} · ${ev.city ?? ''}`, '')
    for (const p of list) lines.push(`- ${p.caption} — ${p.author}, ${p.license}, ${p.page}`)
    lines.push('')
  }
  await writeFile(join(outDir, 'CREDITS.md'), lines.join('\n'))
  log(`Saved ${saved} photos`)
  return manifest
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((e) => { console.error('Photo fetch failed:', e.message); process.exit(1) })
}
