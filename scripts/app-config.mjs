/**
 * The dataset list and the pure functions of app.js (names, formats, colours, addresses),
 * plus the committed data, for the Node scripts that build pages and preview pictures.
 * app.js stays the single source: this runs pieces of it with the vendored D3.
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export const root = new URL('../', import.meta.url);
export const read = p => readFileSync(new URL(p, root), 'utf8');
export const json = p => JSON.parse(read(p));
export const SITE = 'https://maps-mania.k4tech.in';
export const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const app = read('app.js');
const cut = (start, end) => {
  const a = app.indexOf(start), b = app.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`app.js: "${start}" … "${end.trim()}" not found`);
  return app.slice(a, b + end.length);
};
const ctx = vm.createContext({ Intl, console });
vm.runInContext(read('vendor/d3-7.9.0.min.js'), ctx);
vm.runInContext(`${read('data/curated-extra.js')};${read('data/points.js')};`, ctx);
vm.runInContext([
  cut('function esc(', '\n'),
  cut('const LOW_HIGH=', '\n'), cut('const DATASETS=[', '\n];'), cut('const NFHS=', '\n'), cut('const INDIA_DATASETS=[', '\n];'),
  cut('const OFF_MAP={', '};'), cut('const NO_FIGURES=', ';'), cut('const LABELS={', '\n};'), cut('const AGG=', '\n'),
  cut('const quakeColor=', '\n'), cut('const veiColor=', '\n'), cut('const quakeDate=', '\n'),
  cut('const yl=', '\n'), cut('const INR=', '\n'), cut('function fmt(', '\n}\n'),
  cut('function yearRange(', '\n}\n'), cut('function numberScale(', '\n}\n'), cut('function nightRamp(', '\n}\n'), cut('const legendTicks=', '\n'), cut('function discreteLegend(', '\n'),
  cut('const VIEWS={', '\n};'),
  cut('function unitText(', '\n}\n'), cut('function unitFor(', '\n}\n'), cut('const slugify=', '\n'), cut('const slugOf=', '\n'), cut('const mapPath=', '\n'), cut('const placePath=', '\n'), cut('const mapTitle=', '\n'),
  'const names={...OFF_MAP}, placeName=iso=>esc(names[iso]||iso); let cur=DATASETS[0];', // defaults that app.js functions fall back on
].join('\n'), ctx);
export const {
  d3, DATASETS, INDIA_DATASETS, LABELS, OFF_MAP, NO_FIGURES, AGG, CURATED_EXTRA, POINT_DATA, names, placeName,
  VIEWS, fmt, yl, yearRange, numberScale, legendTicks, discreteLegend, unitFor, mapPath, placePath, mapTitle,
} = vm.runInContext('({d3,DATASETS,INDIA_DATASETS,LABELS,OFF_MAP,NO_FIGURES,AGG,CURATED_EXTRA,POINT_DATA,names,placeName,VIEWS,fmt,yl,yearRange,numberScale,legendTicks,discreteLegend,unitFor,mapPath,placePath,mapTitle})', ctx);
export const ALL = [...DATASETS, ...INDIA_DATASETS];

export const world = json('data/world.geo.json'), india = json('data/india/states.geo.json');
for (const f of [...world.features, ...india.features]) names[f.id] = f.properties.name;

/** A dataset's committed values: {years, byYear: {year: Map(place → value)}, start: the year the map opens on}. */
export function record(ds) {
  if (ds.type === 'points') {
    const events = ds.points.key ? POINT_DATA[ds.points.key] : json(ds.points.file).events;
    const years = [...new Set(events.map(e => ds.ptYear(e)))].sort((a, b) => a - b);
    return { events, years, start: years.at(-1) };
  }
  if (ds.type === 'curated') {
    return { years: [ds.snapshot], byYear: { [ds.snapshot]: new Map(Object.entries(CURATED_EXTRA[ds.map])) }, start: ds.snapshot };
  }
  const file = json(ds.type === 'in' ? `data/india/${ds.rec}.json` : `data/wb/${ds.id}.json`), byYear = {};
  for (const [place, values] of Object.entries(file.countries || file.states)) {
    if (AGG.has(place)) continue;
    for (const [y, v] of Object.entries(values)) if (v != null) (byYear[y] ??= new Map()).set(place, +v);
  }
  const [first, last, start = last] = yearRange(ds, byYear, VIEWS[ds.type === 'in' ? 'india' : 'world'].fullCov);
  return { years: Object.keys(byYear).map(Number).filter(y => y >= first && y <= last).sort((a, b) => a - b), byYear, start, note: file.note || '' };
}
