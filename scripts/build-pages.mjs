#!/usr/bin/env node
/**
 * Gives every map its own page: map/<slug>/index.html (World) and india/<slug>/index.html,
 * and every country and state one with all its data (scripts/place-pages.mjs).
 * A map's page is index.html with that map's title, description, address and preview picture in the
 * head, because the crawlers behind chat apps and search engines read those without running
 * app.js. The body gets the map's name, table and source too, so a search engine finds the
 * figures in the page itself. In a browser, app.js then opens the map the address names and
 * fills in the same table again.
 *
 * It also writes /map/ and /india/, which list every map, and sitemap.xml, which lists every
 * page. scripts/check-pages.mjs checks the result.
 *
 *   node scripts/build-pages.mjs        # no packages needed
 *
 * The pages are not committed: Vercel runs this on every deployment (vercel.json), and CI
 * runs it on every pull request.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { placePages } from './place-pages.mjs';
import { ALL, DATASETS, INDIA_DATASETS, SITE, VIEWS, esc, fmt, mapPath, mapTitle, names, placeName, read, record, root, yl } from './app-config.mjs';

const template = read('index.html');
const [START, END] = ['<!-- page:', '<!-- /page -->'];
if (template.split(START).length !== 2 || template.split(END).length !== 2) throw new Error('index.html: expected one "<!-- page: … -->" block closed by "<!-- /page -->"');
/** Replace text that must occur exactly once, so a change to index.html can't quietly skip a step. */
const swap = (html, from, to) => { if (html.split(from).length !== 2) throw new Error(`index.html: expected exactly one ${from}`); return html.replace(from, () => to); };
/** The part of index.html after `from`, up to `to`; the footer keeps its opening tag. */
function between(from, to) {
  const a = template.indexOf(from), b = template.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`index.html: "${from}" … "${to}" not found`);
  return template.slice(from === '<footer>' ? a : a + from.length, b).trimStart();
}

/** A map's own description, without the invitation to use the slider or a list of rounds that the years repeat. */
const about = ds => ds.desc.replace(/\s*[—–.]\s*drag time\.?$/i, '').replace(/\s*[—–]\s*NFHS 2019-21 and 2023-24$/, '').replace(/[.!]$/, '');
function describe(ds, r) {
  const what = about(ds);
  const where = ds.type === 'in' ? 'See every state and union territory on an interactive map of India' : ds.type === 'points' ? 'See them on an interactive world map' : 'See every country on an interactive world map';
  const [a, b] = [r.years[0], r.years.at(-1)];
  return `${what}. ${where}, ${a === b ? yl(a, ds) : `${yl(a, ds)} ${r.years.length === 2 ? 'and' : 'to'} ${yl(b, ds)}`}.`;
}
function head({ title, name, description, path, picture, alt }) {
  const t = esc(title), d = esc(description), url = SITE + path;
  return `<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Maps Mania">
<meta property="og:title" content="${esc(name)}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/pictures/${picture}.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
`;
}

/** The table under a map for the year it opens on, as renderTable() in app.js draws it. */
function table(ds, r) {
  if (ds.type === 'points') {
    const rows = r.events.filter(e => ds.ptYear(e) === r.start).sort((a, b) => ds.ptVal(b) - ds.ptVal(a)).map((e, i) => [i + 1, ...ds.ptRow(e)]);
    return { heads: ds.ptHead(), rows };
  }
  const rank = ds.discrete ? v => Object.keys(ds.discrete).map(Number).indexOf(v) : v => -v;
  const rows = [...r.byYear[r.start]].sort(([a, v], [b, w]) => rank(v) - rank(w) || (ds.discrete ? names[a].localeCompare(names[b]) : 0))
    .map(([place, v], i, all) => [ds.discrete ? i + 1 : all.findIndex(x => x[1] === v) + 1, `<b>${placeName(place)}</b> <small>${place}</small>`, `<b>${fmt(v, ds)}</b>`, yl(r.start, ds)]);
  return { heads: [VIEWS[ds.type === 'in' ? 'india' : 'world'].Unit, `${esc(ds.label)} (${esc(ds.unit)})`, 'Year'], rows };
}
/** /map/ and /india/: every map of a view, by subject, as plain links. */
function listPage(path, datasets) {
  const state = path === '/india/', cats = [...new Set(datasets.map(d => d.cat))];
  const other = state ? `<a href="/map/">World maps</a>` : `<a href="/india/">Maps of India by state</a>`;
  return {
    path, picture: state ? 'india/population' : 'home', alt: state ? 'Map of India by state' : 'World map coloured by population',
    title: `${state ? 'All maps of India by state' : 'All world maps'} | Maps Mania`,
    description: state ? `${datasets.length} interactive maps of India’s states and union territories from official statistics: population, literacy, income, health, women and society.`
      : `${datasets.length} interactive world maps, many with a timeline: population, GDP, CO₂, life expectancy, languages, volcanoes, Nobel laureates and more.`,
    body: `<main class="section place"><p class="crumbs"><a href="/">← Back to the map</a> ${other} <a href="/country/">Countries and states</a></p>
<div class="sec-head"><h1>${state ? 'India by state' : 'World maps'}</h1><p>${datasets.length} maps, each with its source.</p></div>
${cats.map(cat => `<div class="sec-head"><h2>${cat}</h2></div><ul class="map-list">${datasets.filter(d => d.cat === cat).map(d => `<li><a href="${mapPath(d)}">${d.icon} ${esc(d.label)}</a> <span>${esc(about(d))}</span></li>`).join('')}</ul>`).join('\n')}
</main>`,
  };
}

for (const dir of ['map/', 'india/', 'country/', 'state/']) rmSync(new URL(dir, root), { recursive: true, force: true });
const write = (path, html) => { mkdirSync(new URL('.' + path, root), { recursive: true }); writeFileSync(new URL(`.${path}index.html`, root), html); };
const paths = new Set();
for (const ds of ALL) {
  const path = mapPath(ds), id = path.slice(1, -1);
  if (paths.has(path)) throw new Error(`two maps share the address ${path}: give one a slug:'…' in app.js`);
  paths.add(path);
  if (!existsSync(new URL(`pictures/${id}.png`, root))) throw new Error(`pictures/${id}.png is missing: run scripts/build-pictures.mjs`);
  const title = mapTitle(ds), name = title.replace(' | Maps Mania', '');
  let html = template.slice(0, template.indexOf(START)) + head({ title, name, description: describe(ds, record(ds)), path, picture: id, alt: name }) + template.slice(template.indexOf(END) + END.length + 1);
  // On a map's page the map is the subject, so its name is the h1.
  html = swap(html, '<h1 id="viewTitle">World Explorer</h1>', '<h2 id="viewTitle">World Explorer</h2>');
  html = swap(html, '<h2 id="mapTitle">Population</h2>', `<h1 id="mapTitle">${ds.icon} ${esc(ds.label)}</h1>`);
  html = swap(html, '<p id="mapSub"></p>', `<p id="mapSub">${esc(ds.desc)}</p>`);
  html = swap(html, '<p id="sourceNote" class="source-note"></p>', `<p id="sourceNote" class="source-note">Source: ${esc(ds.source)}</p>`);
  html = swap(html, '<p class="no-map">', `<img src="/pictures/${id}.png" width="1200" height="630" alt="${esc(name)}"><p class="no-map">`);
  // What app.js sets once it runs, so the page reads right before and without it.
  const r = record(ds), view = VIEWS[ds.type === 'in' ? 'india' : 'world'], hide = what => { html = swap(html, what, what + ' hidden'); };
  html = swap(html, '<span id="yearLabel" class="year">2024</span>', `<span id="yearLabel" class="year">${yl(r.start, ds)}</span>`);
  html = swap(html, 'id="rangeLabel">1960 — 2024<', `id="rangeLabel">${yl(r.years[0], ds)} — ${yl(r.years.at(-1), ds)}<`);
  html = swap(html, '<p id="tableSub">Ranked highest-first. Click a row to spotlight the country on the map.</p>',
    `<p id="tableSub">${ds.type === 'points' ? 'Largest first. Click a row (or press Enter) to fly to it on the map.' : `${ds.discrete ? 'Grouped by category.' : 'Ranked highest-first.'} Click a row (or press Enter) to spotlight the ${view.unit} on the map.`}</p>`);
  if (r.years.length < 2) hide('<div class="timeline" id="timelineBar"');
  if (ds.type === 'in') {
    const { world, india } = VIEWS;
    hide('<button id="globeBtn"');
    html = swap(html, `placeholder="${world.search}" aria-label="Search country"`, `placeholder="${india.search}" aria-label="Search state"`);
    html = swap(html, 'Click a country for details', 'Click a state for details');
    html = swap(html, '⚖️ Compare two countries', '⚖️ Compare two states');
    for (const key of ['title', 'lead', 'table']) html = swap(html, `>${world[key]}</`, `>${india[key]}</`);
    html = swap(html, 'data-view="world" class="active" aria-pressed="true"', 'data-view="world" aria-pressed="false"');
    html = swap(html, 'data-view="india" aria-pressed="false"', 'data-view="india" class="active" aria-pressed="true"');
  }
  const { heads, rows } = table(ds, r);
  html = swap(html, '<th>#</th><th>Country</th><th id="thMetric">Value</th><th>Year</th>', `<th>#</th><th>${heads[0]}</th><th id="thMetric">${heads[1]}</th><th>${heads[2]}</th>`);
  html = swap(html, '<tbody id="tableBody"></tbody>', `<tbody id="tableBody">${rows.map(cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`);
  write(path, html);
}
const places = placePages(), lists = [listPage('/map/', DATASETS), listPage('/india/', INDIA_DATASETS)];
for (const { path, body, ...meta } of [...lists, ...places]) {
  if (paths.has(path)) throw new Error(`two pages share the address ${path}`);
  paths.add(path);
  write(path, `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${head({ name: meta.title.replace(' | Maps Mania', ''), path, ...meta })}${between('<!-- /page -->', '<script src="/vendor/')}<script defer src="/_vercel/insights/script.js"></script>
</head><body>
${between('</head><body>', '<main').replaceAll('href="#', 'href="/#')}${body}
${between('<footer>', '<script src="/data/').replaceAll('href="#', 'href="/#')}</body></html>
`);
}
writeFileSync(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...paths].map(p => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`Built ${ALL.length} map pages and ${places.length} country and state pages, 2 lists of maps and sitemap.xml.`);
