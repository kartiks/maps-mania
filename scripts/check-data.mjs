#!/usr/bin/env node
/**
 * Consistency checks for the committed data and the dataset config in app.js.
 * No dependencies; run from anywhere:   node scripts/check-data.mjs
 * Exits non-zero (and lists every problem) if anything is off. Run in CI.
 */
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const json = p => JSON.parse(read(p));
const errors = [], warnings = [];
const err = m => errors.push(m), warn = m => warnings.push(m);

// ---------------------------------------------------------------- map boundaries
const geo = json('data/world.geo.json').features;
const ids = geo.map(f => f.id), idSet = new Set(ids);
if (idSet.size !== ids.length) err(`world.geo.json: duplicate feature ids: ${ids.filter((x, i) => ids.indexOf(x) !== i).join(' ')}`);
for (const id of ids) if (!/^[A-Z]{3}$/.test(id)) err(`world.geo.json: id "${id}" is not a 3-letter code`);

// ---------------------------------------------------------------- app.js config (evaluated with a stub d3)
const app = read('app.js');
const slice = (start, end) => { const a = app.indexOf(start); if (a < 0) throw new Error(`app.js: "${start}" not found`); return app.slice(a, app.indexOf(end, a) + end.length); };
const ctx = { d3: new Proxy({}, { get: () => () => '#000' }) };
vm.createContext(ctx);
vm.runInContext(read('data/curated-extra.js') + ';this.CURATED_EXTRA=CURATED_EXTRA;', ctx);
vm.runInContext(read('data/points.js') + ';this.POINT_DATA=POINT_DATA;', ctx);
vm.runInContext([
  'const quakeColor=()=>0,quakeDate=()=>"",esc=s=>s;',
  slice('const DATASETS=[', '];'), slice('const LABELS={', '};'), slice('const RELATED_PAIR={', '};'),
  slice('const AGG=new Set(', ');'),
  'this.DATASETS=DATASETS;this.LABELS=LABELS;this.RELATED_PAIR=RELATED_PAIR;this.AGG=AGG;',
].join('\n'), ctx);
const { DATASETS, LABELS, RELATED_PAIR, AGG, CURATED_EXTRA, POINT_DATA } = ctx;
const byId = Object.fromEntries(DATASETS.map(d => [d.id, d]));
if (Object.keys(byId).length !== DATASETS.length) err('app.js: duplicate dataset ids');

// ---------------------------------------------------------------- World Bank datasets
const list = json('data/wb/indicators.json'), manifest = json('data/wb/manifest.json');
if ([...AGG].sort().join() !== [...list.aggregates].sort().join()) err('app.js AGG differs from data/wb/indicators.json aggregates');
for (const [id, code] of Object.entries(list.indicators)) {
  const d = byId[id];
  if (!d || d.type !== 'wb') { err(`indicators.json: "${id}" has no World Bank dataset in app.js`); continue; }
  if (d.code !== code) err(`${id}: app.js code ${d.code} ≠ indicators.json ${code}`);
}
for (const d of DATASETS.filter(d => d.type === 'wb')) {
  if (!list.indicators[d.id]) err(`${d.id}: missing from data/wb/indicators.json`);
  const f = `data/wb/${d.id}.json`;
  if (!existsSync(new URL(f, root))) { err(`${d.id}: ${f} missing`); continue; }
  const rec = json(f);
  if (rec.code !== d.code) err(`${f}: code ${rec.code} ≠ ${d.code}`);
  const leaked = Object.keys(rec.countries).filter(i => AGG.has(i));
  if (leaked.length) err(`${f}: aggregates in record: ${leaked.join(' ')}`);
  if (Object.keys(rec.countries).length < 100) warn(`${f}: only ${Object.keys(rec.countries).length} countries`);
  const m = manifest.datasets[d.id];
  if (!m) err(`manifest.json: no entry for ${d.id}`);
  else if (m.countries !== Object.keys(rec.countries).length) err(`manifest.json: ${d.id} says ${m.countries} countries, file has ${Object.keys(rec.countries).length}`);
}

// ---------------------------------------------------------------- curated snapshots
for (const d of DATASETS.filter(d => d.type === 'curated')) {
  const m = CURATED_EXTRA[d.map];
  if (!m) { err(`${d.id}: CURATED_EXTRA["${d.map}"] missing`); continue; }
  const onMap = Object.keys(m).filter(i => idSet.has(i));
  if (!onMap.length) err(`${d.id}: no values for any map country`);
  for (const [iso, v] of Object.entries(m)) {
    if (typeof v !== 'number' || !isFinite(v)) err(`${d.id}: ${iso} = ${v} is not a number`);
    if (d.discrete && !(v in d.discrete)) err(`${d.id}: ${iso} = ${v} has no colour in discrete`);
  }
  if (d.discrete) {
    const labels = LABELS[d.fmt];
    if (!labels) err(`${d.id}: fmt "${d.fmt}" has no LABELS entry`);
    else for (const k of Object.keys(d.discrete)) if (labels[k] == null) err(`${d.id}: category ${k} has no label in LABELS.${d.fmt}`);
  }
  if (m.ATA != null) err(`${d.id}: Antarctica carries a value (the site says it carries none)`);
}
const cw = CURATED_EXTRA.commonwealth || {};
if (Object.values(cw).filter(v => v === 1).length < 40) err('commonwealth: fewer than 40 members on the map');

// ---------------------------------------------------------------- related facts and points
for (const [from, to] of Object.entries(RELATED_PAIR)) {
  if (!byId[from]) err(`RELATED_PAIR: unknown dataset "${from}"`);
  if (!byId[to] || byId[to].type !== 'curated') err(`RELATED_PAIR: "${from}" → "${to}" is not a curated dataset`);
  if (from === to) err(`RELATED_PAIR: "${from}" points to itself`);
}
for (const d of DATASETS.filter(d => d.type === 'points')) {
  if (d.points.key && !POINT_DATA[d.points.key]?.length) err(`${d.id}: POINT_DATA["${d.points.key}"] missing or empty`);
  if (d.points.file) {
    const ev = json(d.points.file).events;
    if (!ev?.length) err(`${d.id}: ${d.points.file} has no events`);
    const idsP = new Set(ev.map(e => e.id));
    if (idsP.size !== ev.length) err(`${d.id}: duplicate event ids in ${d.points.file}`);
  }
}

for (const w of warnings) console.warn('warn:', w);
if (errors.length) { for (const e of errors) console.error('error:', e); console.error(`\n${errors.length} problem(s).`); process.exit(1); }
console.log(`OK — ${DATASETS.length} datasets, ${ids.length} map features, ${Object.keys(list.indicators).length} World Bank indicators checked.`);
