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
  'const quakeColor=()=>0,quakeDate=()=>"",veiColor=()=>0,esc=s=>s,LOW_HIGH=()=>"#000";',
  slice('const DATASETS=[', '];'), slice('const LABELS={', '};'), slice('const OFF_MAP={', '};'), slice('const COUNTRY_ALIAS={', '};'), slice('const RELATED_PAIR={', '};'), slice('const QUIZ=[', '];'),
  slice('const AGG=new Set(', ');'),
  slice('const NFHS={', '}};'), slice('const INDIA_DATASETS=[', '];'), slice('const INDIA_RELATED={', '};'),
  'this.DATASETS=DATASETS;this.LABELS=LABELS;this.OFF_MAP=OFF_MAP;this.COUNTRY_ALIAS=COUNTRY_ALIAS;this.RELATED_PAIR=RELATED_PAIR;this.QUIZ=QUIZ;this.AGG=AGG;this.INDIA_DATASETS=INDIA_DATASETS;this.INDIA_RELATED=INDIA_RELATED;',
].join('\n'), ctx);
const { DATASETS, LABELS, OFF_MAP, COUNTRY_ALIAS, RELATED_PAIR, QUIZ, AGG, CURATED_EXTRA, POINT_DATA, INDIA_DATASETS, INDIA_RELATED } = ctx;
// Every place in the data needs a name: from the map, or from OFF_MAP if it is too small to draw.
const named = i => idSet.has(i) || !!OFF_MAP[i];
for (const i of Object.keys(OFF_MAP)) if (idSet.has(i)) err(`app.js OFF_MAP: ${i} is on the map, so its name comes from there`);
for (const [k, i] of Object.entries(COUNTRY_ALIAS)) if (!named(i)) err(`app.js COUNTRY_ALIAS: "${k}" points at ${i}, which has no name`);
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
  const nameless = Object.keys(rec.countries).filter(i => !named(i));
  if (nameless.length) err(`${f}: no name in app.js OFF_MAP for ${nameless.join(' ')}`);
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
  const nameless = Object.keys(m).filter(i => !named(i));
  if (nameless.length) err(`${d.id}: no name in app.js OFF_MAP for ${nameless.join(' ')}`);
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
  for (const p of POINT_DATA[d.points.key] || []) if (!named(p.c)) err(`${d.id}: ${p.n} has country ${p.c}, which has no name`);
  if (d.points.file) {
    const ev = json(d.points.file).events;
    if (!ev?.length) err(`${d.id}: ${d.points.file} has no events`);
    const idsP = new Set(ev.map(e => e.id));
    if (idsP.size !== ev.length) err(`${d.id}: duplicate event ids in ${d.points.file}`);
  }
}

// ---------------------------------------------------------------- the game: maps of numbers, each in one family
const asked = QUIZ.flat();
if (new Set(asked).size !== asked.length) err('app.js QUIZ: a map is listed twice');
if (QUIZ.length < 9) err('app.js QUIZ: a game can use up five small families, and its last question needs four more');
for (const id of asked) {
  const d = byId[id];
  if (!d) err(`app.js QUIZ: no world dataset "${id}"`);
  else if (d.type === 'points' || d.discrete || d.diverging) err(`app.js QUIZ: "${id}" is not a map where brighter means more`);
}

// ---------------------------------------------------------------- India view (data/india/, built by scripts/build-india.py)
const ig = json('data/india/states.geo.json').features;
const iIds = ig.map(f => f.id), iSet = new Set(iIds);
if (iIds.length !== 36) err(`india/states.geo.json: ${iIds.length} features, expected 36 states and UTs`);
if (iSet.size !== iIds.length) err('india/states.geo.json: duplicate ids');
for (const f of ig) {
  if (!/^IN-[A-Z]{2}$/.test(f.id)) err(`india/states.geo.json: id "${f.id}" is not an ISO 3166-2:IN code`);
  if (!f.properties?.name || !['State', 'UT'].includes(f.properties.type)) err(`india/states.geo.json: ${f.id} lacks a name or State/UT type`);
}
const states = ig.filter(f => f.properties.type === 'State').length;
if (states !== 28) err(`india/states.geo.json: ${states} states, expected 28 (+ 8 UTs)`);
const iById = Object.fromEntries(INDIA_DATASETS.map(d => [d.id, d]));
if (Object.keys(iById).length !== INDIA_DATASETS.length) err('app.js: duplicate India dataset ids');
const FMTS = new Set([...app.matchAll(/case '([a-z0-9]+)':return/g)].map(m => m[1]));
for (const d of INDIA_DATASETS) {
  if (!d.id.startsWith('in-')) err(`${d.id}: India dataset ids must start with "in-" (world ids share the cache)`);
  if (byId[d.id]) err(`${d.id}: also a world dataset id`);
  if (d.type !== 'in') err(`${d.id}: type should be "in"`);
  if (!FMTS.has(d.fmt)) err(`${d.id}: fmt "${d.fmt}" is not one fmt() in app.js handles`);
  if ('fy' in d && d.fy !== true) err(`${d.id}: fy must be true or absent`);
  const f = `data/india/${d.rec}.json`;
  if (!existsSync(new URL(f, root))) { err(`${d.id}: ${f} missing`); continue; }
  const rec = json(f);
  if (rec.id !== d.rec) err(`${f}: id ${rec.id} ≠ ${d.rec}`);
  const codes = Object.keys(rec.states || {});
  if (codes.length < 30) err(`${f}: only ${codes.length} states/UTs`);
  for (const c of codes) {
    if (!iSet.has(c)) err(`${f}: ${c} is not on the India map`);
    for (const [y, v] of Object.entries(rec.states[c])) {
      if (!/^\d{4}$/.test(y) || !rec.years.includes(y)) err(`${f}: ${c} has year "${y}" not in its years list`);
      if (typeof v !== 'number' || !isFinite(v)) err(`${f}: ${c} ${y} = ${v} is not a number`);
    }
  }
  for (const y of rec.years || []) if (!codes.some(c => y in rec.states[c])) err(`${f}: year ${y} is listed but has no values`);
  if (d.fy && !(rec.years || []).every(y => /^\d{4}$/.test(y))) err(`${f}: fiscal years must be stored as their starting year`);
  // Survey rounds: every year needs a label, and the slider (min = first year, step) must land on each of them.
  if (d.rounds || d.step) {
    const ys = (rec.years || []).map(Number);
    const cnt = y => codes.filter(c => String(y) in rec.states[c]).length;
    const start = ys.find(y => cnt(y) >= 15) ?? ys[0]; // where deriveRange in app.js starts the slider
    for (const y of ys) {
      if (d.rounds && !d.rounds[y]) err(`${d.id}: year ${y} has no round label`);
      if (y >= start && (y - start) % (d.step || 1)) err(`${d.id}: year ${y} is off the slider (starts ${start}, step ${d.step})`);
    }
  }
}
for (const [from, to] of Object.entries(INDIA_RELATED)) {
  if (!iById[from] || !iById[to]) err(`INDIA_RELATED: unknown dataset in "${from}" → "${to}"`);
  if (from === to) err(`INDIA_RELATED: "${from}" points to itself`);
}

for (const w of warnings) console.warn('warn:', w);
if (errors.length) { for (const e of errors) console.error('error:', e); console.error(`\n${errors.length} problem(s).`); process.exit(1); }
console.log(`OK — ${DATASETS.length} datasets, ${ids.length} map features, ${Object.keys(list.indicators).length} World Bank indicators, ${INDIA_DATASETS.length} India datasets on ${iIds.length} states/UTs checked.`);
