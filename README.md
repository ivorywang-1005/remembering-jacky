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
| Map | [MapLibre GL JS](https://maplibre.org) (globe view, 3D buildings) on free [OpenFreeMap](https://openfreemap.org) vector tiles, with a custom ink-wash style in `src/mapStyle.ts` |
| Fly-in → scene | `map.flyTo`, then a [Framer Motion](https://motion.dev) fade into the scene; cuts straight in when the visitor prefers reduced motion |
| 3D scenes | [React Three Fiber](https://r3f.docs.pmnd.rs) + drei: a 360° panorama sphere with the sketched figures as billboards |
| Hosting | GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main` |

## Editing the content

Everything lives in **`src/data/events.json`**. Each event has:

- Sources behind a paywall get `"paywall": true`, which shows a small "(subscription)" tag. Where you can, pair them with a free source or a gift link.
- `date`, `sort` (a number used for ordering and the timeline), `title`, `place`, `body`, `sources`
- `status`: `reported`, `imagined`, `planned`, `silence` (words only, no scene) or `memorial`
- `lngLat`, `zoom`, `pitch`, `bearing`: where the map flies to
- `scene.figures`: sketches from `public/figures/` and where they stand (`angle` in degrees from straight ahead)
- `scene.panorama` (optional): a 360° equirectangular photo in `public/panoramas/`. Until one is added, the scene shows an ink-wash placeholder and names the photo it needs in `scene.setting`.

## Running it locally

```bash
npm install
npm run dev
```

## Map data

© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, served by OpenFreeMap. Coastline fallback derived from the `global-land-mask` dataset.
