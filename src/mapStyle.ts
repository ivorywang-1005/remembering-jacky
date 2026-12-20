import type { StyleSpecification } from 'maplibre-gl'

// Ink-wash basemap on OpenFreeMap vector tiles (OpenMapTiles schema). No API key needed.
const PAPER = '#F7F4EE'
const LAND = '#E8E3D8'
const INK = '#1F1B16'

const name = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']] as unknown as string

export function inkStyle(base: string): StyleSpecification {
  return {
    version: 8,
    projection: { type: 'globe' },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      coast: { type: 'geojson', data: `${base}data/coast.json` },
    },
    layers: [
      // Paper at world scale (sea), land colour once zoomed in, where the vector tiles draw water on top.
      { id: 'paper', type: 'background', paint: { 'background-color': ['interpolate', ['linear'], ['zoom'], 5, PAPER, 6.5, LAND] } },
      {
        // Coarse land wash from our own file: the world reads even before (or without) the vector tiles.
        id: 'coast-fill', type: 'fill', source: 'coast', maxzoom: 7,
        paint: { 'fill-color': LAND, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 1, 6.5, 0] },
      },
      {
        id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover',
        paint: { 'fill-color': '#DCD6C8', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.25, 12, 0.5] },
      },
      {
        id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', minzoom: 9,
        paint: { 'fill-color': '#DAD5C6', 'fill-opacity': 0.6 },
      },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': PAPER } },
      {
        id: 'water-edge', type: 'line', source: 'omt', 'source-layer': 'water',
        paint: {
          'line-color': INK,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.3, 10, 0.14],
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 12, 1.2],
          'line-blur': 0.8,
        },
      },
      {
        id: 'coast-brush', type: 'line', source: 'coast', maxzoom: 5,
        paint: { 'line-color': INK, 'line-opacity': 0.22, 'line-width': 1.2, 'line-blur': 1.4 },
      },
      {
        id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', minzoom: 8,
        paint: { 'line-color': '#D2CBBC', 'line-width': 1 },
      },
      {
        id: 'boundary', type: 'line', source: 'omt', 'source-layer': 'boundary',
        filter: ['==', ['get', 'admin_level'], 2],
        paint: { 'line-color': '#B5AC9C', 'line-width': 0.7, 'line-dasharray': [3, 2] },
      },
      {
        id: 'roads-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 12,
        filter: ['match', ['get', 'class'], ['minor', 'service', 'street', 'tertiary'], true, false],
        paint: { 'line-color': '#D6CFC1', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 17, 6] },
      },
      {
        id: 'roads-major', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 6,
        filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false],
        paint: { 'line-color': '#C9C1B1', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 17, 10] },
      },
      {
        id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 12,
        filter: ['match', ['get', 'class'], ['rail', 'transit'], true, false],
        paint: { 'line-color': '#9C9384', 'line-width': 1, 'line-dasharray': [2, 2] },
      },
      {
        id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14,
        paint: {
          'fill-extrusion-color': '#DAD3C5',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.88,
        },
      },
      {
        id: 'place-country', type: 'symbol', source: 'omt', 'source-layer': 'place', maxzoom: 6,
        filter: ['==', ['get', 'class'], 'country'],
        layout: { 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.1 },
        paint: { 'text-color': '#7A7166', 'text-halo-color': PAPER, 'text-halo-width': 1.2 },
      },
      {
        id: 'place-city', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 5,
        filter: ['match', ['get', 'class'], ['city', 'town', 'suburb', 'neighbourhood'], true, false],
        layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 14, 13] },
        paint: { 'text-color': '#5E564E', 'text-halo-color': PAPER, 'text-halo-width': 1.4 },
      },
      {
        id: 'road-names', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 15,
        layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11 },
        paint: { 'text-color': '#7A7166', 'text-halo-color': PAPER, 'text-halo-width': 1.2 },
      },
    ],
  } as StyleSpecification
}
