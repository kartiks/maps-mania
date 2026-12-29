#!/usr/bin/env node
/**
 * Gives every map its own page: map/<slug>/index.html (World) and india/<slug>/index.html,
 * and every country and state one with all its data (scripts/place-pages.mjs).
 * A map's page is index.html with that map's title, description, address and preview picture in the
 * head, because the crawlers behind chat apps and search engines read those without running
 * app.js. In a browser, app.js then opens the map the address names.
 *
 *   node scripts/build-pages.mjs        # no packages needed
 *
 * The pages are not committed: Vercel runs this on every deployment (vercel.json), and CI
 * runs it on every pull request.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { placePages } from './place-pages.mjs';
import { ALL, SITE, esc, mapPath, mapTitle, read, record, root, yl } from './app-config.mjs';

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

function describe(ds, r) {
  const what = ds.desc.replace(/\s*[—–.]\s*drag time\.?$/i, '').replace(/\.$/, '');
  const where = ds.type === 'in' ? 'See every state and union territory on an interactive map of India' : ds.type === 'points' ? 'See them on an interactive world map' : 'See every country on an interactive world map';
  const [a, b] = [r.years[0], r.years.at(-1)];
  return `${what}. ${where}, ${a === b ? yl(a, ds) : `${yl(a, ds)} to ${yl(b, ds)}`}.`;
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
  html = swap(html, '<h3 id="mapTitle">Population</h3>', `<h3 id="mapTitle">${ds.icon} ${esc(ds.label)}</h3>`);
  html = swap(html, '<p id="mapSub"></p>', `<p id="mapSub">${esc(ds.desc)}</p>`);
  write(path, html);
}
const places = placePages();
for (const { path, body, ...meta } of places) {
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
console.log(`Built ${ALL.length} map pages and ${places.length} country and state pages.`);
