# He just wanted to get home · Remembering Jacky Liang 梁杰财

A community memorial map for Jie Cai “Jacky” Liang (1984 – 2026), a chef from Enping, Guangdong, who was killed in New York in December 2026.

It follows his life from Enping to Venezuela to Brooklyn, his last day, the flight home he never took, and the vigils held in more than 100 cities after his death. Click any moment on the map, the timeline or the journey panel (move to the left edge): the map flies down to the place and opens a street-level scene you can drag to look around.

## Content principles

- **Every reported fact links to its source.** Moments no one has reported are labelled *Imagined · not documented*.
- **People are sketches.** Jacky’s face is a placeholder until a portrait drawn from a photo his family chooses is ready. His son, a minor, is never named or shown with a face.
- **No home addresses.** His hometown is shown at town level.
- **The attack and his death are told in words only.** The accused minors never appear.
- **Photos and video only with permission** from the people who took them.
- **No crowd numbers.** Memorials show place, date, photos, video and news coverage.

Corrections, photos (with permission) and memories are welcome: please open an issue.

## How it’s built

| Part | Tool |
| --- | --- |
| App | [Vite](https://vite.dev) + React + TypeScript |
| Map | Google Maps JavaScript API with a custom ink-wash style (`src/google.ts`). Without a key it falls back to [MapLibre GL JS](https://maplibre.org) on free [OpenFreeMap](https://openfreemap.org) tiles (`src/mapStyle.ts`) |
| Fly-in → scene | `map.flyTo`, then a [Framer Motion](https://motion.dev) fade into the scene; cuts straight in when the visitor prefers reduced motion |
| Scenes | Google Street View with the sketched figures pinned into the panorama (`src/StreetViewScene.tsx`). Where there is no Street View (Enping, Venezuela) or no key, an ink-wash 360° scene in [React Three Fiber](https://r3f.docs.pmnd.rs) |
| Hosting | GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main` |

## Editing the content

Everything lives in **`src/data/events.json`**. Each event has:

- Sources behind a paywall get `"paywall": true`, which shows a small "(subscription)" tag. Where you can, pair them with a free source or a gift link.
- `date`, `sort` (a number used for ordering and the timeline), `title`, `place`, `body`, `sources`
- `status`: `reported`, `imagined`, `planned`, `silence` (words only, no scene) or `memorial`
- `lngLat`, `zoom`, `pitch`, `bearing`: where the map flies to
- `scene.figures`: sketches from `public/figures/` and where they stand (`angle` in degrees from straight ahead)
- `scene.panorama` (optional): a 360° equirectangular photo in `public/panoramas/`. Until one is added, the scene shows an ink-wash placeholder and names the photo it needs in `scene.setting`.

## Google Maps key

The key is read at build time and never committed.

1. In Google Cloud, enable **Maps JavaScript API** (the base map and Street View both run through it).
2. Restrict the key: *Application restrictions* → **Websites** → `https://<your-username>.github.io/*` and `http://localhost:5173/*`; *API restrictions* → **Maps JavaScript API** only.
3. Set a budget alert. Dynamic Maps and Dynamic Street View each have a free monthly allowance.
4. Add it to the repo: **Settings → Secrets and variables → Actions → New repository secret**, named `GOOGLE_MAPS_API_KEY`.
5. For local work, copy `.env.example` to `.env.local` and paste the key there.

Street View imagery is shown live through Google's own viewer and is never saved or restyled; only the sketches are ours.

## Running it locally

```bash
npm install
npm run dev
```

## Map data

© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, served by OpenFreeMap. Coastline fallback derived from the `global-land-mask` dataset.

## Memorial photos

Memorial events show freely licensed photos from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Remembrance_events_for_Jacky_Jie_Cai_Liang) instead of Street View. Use ← → to move through an event's photos; past the last photo the arrows move to the next moment.

- Which photos belong to which event is set by the `photos` list on each event in `src/data/events.json` (a Commons category, optional `include` / `exclude` patterns on file names, or a list of `files`).
- **To hide a photo**, add its file name to that source's `exclude` pattern, for example `"exclude": "- 027\\.jpg$|Some file name"`.
- At deploy time `scripts/fetch-photos.mjs` saves copies into the site (`public/photos/`) with `manifest.json` and a `CREDITS.md` listing every photo's photographer and license. If Commons can't be reached, the site loads the same photos live from Commons.
- Every photo is shown with its photographer, license and a link to its Commons page, as the licenses require.
- Undescribed photos from the December 12 Brooklyn vigil (files 021–038) are left out on purpose: Jacky's son was at that vigil, and the site never shows him. Review them before including them.
- News photos (NYT, AP, Reuters and others) are not included: they need permission. Track requests in the project spreadsheet.
