#!/usr/bin/env node
/**
 * The preview picture chat apps show for a link: one 1200×630 PNG per map, plus the home page's.
 *
 *   npm install --no-save @resvg/resvg-js sharp @expo-google-fonts/fraunces @expo-google-fonts/outfit
 *   node scripts/build-pictures.mjs            # draws the pictures whose data, colours or words changed
 *   node scripts/build-pictures.mjs --check    # draws nothing, needs no packages; fails if any is out of date (CI)
 *
 * The PNGs are committed, so neither the site nor its deployment needs those packages.
 * pictures/manifest.json holds two hashes for each: of what it was drawn from, and of the PNG.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL, d3, discreteLegend, esc, fmt, india, json, mapPath, numberScale, record, root, world, yl } from './app-config.mjs';

const DESIGN = 1; // raise it after changing how pictures look, to redraw them all
const W = 1200, H = 630;
const file = p => fileURLToPath(new URL(p, root));

// ---------------------------------------------------------------- what goes in a picture
function spec(ds) {
  const r = record(ds), inIndia = ds.type === 'in';
  const out = { title: ds.label, view: inIndia ? 'india' : 'world' };
  if (ds.type === 'points') {
    // Many years hold only a dot or two, so the picture shows the whole record.
    out.sub = `World map, ${r.years.length > 1 ? `${r.years[0]}–${r.years.at(-1)}` : r.years[0]}`;
    out.dots = r.events.map(e => [e.lon, e.lat, +ds.ptSize(e).toFixed(2), String(ds.ptColor(e))]);
    return out;
  }
  const values = r.byYear[r.start], color = ds.discrete ? v => ds.discrete[v] : null;
  out.sub = `${inIndia ? 'India by state' : 'World map'}, ${yl(r.start, ds)}`;
  if (ds.discrete) {
    const used = new Set(values.values());
    out.swatches = discreteLegend(ds).filter(([k]) => used.has(k)).map(([k, label]) => [ds.discrete[k], label.replace(/[^\p{L}\p{N}\p{P} ]/gu, '').trim()]);
    if (out.swatches.length > 7) out.swatches.splice(6, Infinity, ['none', `and ${out.swatches.length - 6} more, on the site`]); // the most there is room for
    out.fills = Object.fromEntries([...values].map(([p, v]) => [p, color(v)]));
  } else {
    const sc = numberScale(ds, [...values.values()]);
    out.legend = { colors: d3.range(0, 1.0001, .1).map(t => sc.color(sc.at(t))), ticks: sc.ticks.map(v => fmt(v, ds)) };
    out.fills = Object.fromEntries([...values].map(([p, v]) => [p, sc.color(v)]));
  }
  return out;
}
const specs = Object.fromEntries(ALL.map(ds => [mapPath(ds).slice(1, -1), spec(ds)]));
specs.home = { ...specs['map/population'], title: 'See the world in data', sub: `${ALL.length} interactive maps, with timelines` };

// ---------------------------------------------------------------- drawing
const shapes = { world: world.features.filter(f => f.id !== 'ATA').sort((a, b) => (a.id === 'IND') - (b.id === 'IND')), india: india.features };
function svg(s) {
  const inIndia = s.view === 'india', fc = { type: 'FeatureCollection', features: shapes[s.view] };
  const proj = inIndia ? d3.geoConicConformal().parallels([12, 28]).rotate([-80, 0]).fitExtent([[590, 22], [W - 40, H - 22]], fc)
    : d3.geoNaturalEarth1().fitExtent([[24, 122], [W - 24, H - 14]], fc);
  const path = d3.geoPath(proj).digits(1);
  const land = fc.features.map(f => `<path d="${path(f)}" fill="${s.dots ? '#ece5d3' : s.fills[f.id] || 'url(#none)'}"/>`).join('');
  const dots = (s.dots || []).map(([lon, lat, size, fill]) => { const [x, y] = proj([lon, lat]); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size}" fill="${fill}"/>`; }).join('');
  // Titles beside India wrap; the world's sit on one line above the map.
  const lines = [''];
  for (const w of s.title.split(' ')) { const l = lines.at(-1); if (inIndia && l && (l + ' ' + w).length > 15) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w; }
  const size = inIndia ? Math.min(66, 900 / Math.max(...lines.map(l => l.length))) : 60, y0 = inIndia ? 170 : 72;
  const title = lines.map((l, i) => `<text x="44" y="${y0 + i * size * 1.1}" class="t" font-size="${size}">${esc(l).replace('₂', '<tspan font-size="60%" dy=".12em">2</tspan><tspan dy="-.07em">\u200b</tspan>')}</text>`).join('');
  const subY = y0 + (lines.length - 1) * size * 1.1 + 40, lx = 44, ly = inIndia ? 530 : 556;
  let legend = '';
  if (s.legend) {
    const n = s.legend.ticks.length, anchor = ['start', 'middle', 'end'], lw = s.legend.ticks.join('').length > 21 ? 440 : 300;
    legend = `<linearGradient id="lg">${s.legend.colors.map((c, i) => `<stop offset="${i * 10}%" stop-color="${c}"/>`).join('')}</linearGradient>`
      + `<rect x="${lx}" y="${ly}" width="${lw}" height="16" rx="8" fill="url(#lg)"/>`
      + s.legend.ticks.map((t, i) => `<text class="s" x="${lx + (n > 1 ? i * lw / 2 : 0)}" y="${ly + 42}" text-anchor="${anchor[i]}">${esc(t)}</text>`).join('');
  }
  if (s.swatches) legend = s.swatches.map(([c, l], i) => { const y = ly + 42 - (s.swatches.length - 1 - i) * 30; return `<rect x="${lx}" y="${y - 17}" width="20" height="20" rx="5" fill="${c}"/><text class="s" x="${lx + 30}" y="${y}">${esc(l)}</text>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>text{font-family:Outfit}.t{font-family:Fraunces;font-weight:900;fill:#fff}.s{font-size:22px;fill:#d6e9fa;font-weight:600}</style>
<pattern id="none" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#dfe3e0"/><line x1="0" y1="0" x2="0" y2="6" stroke="#b9c0bb" stroke-width="2"/></pattern>
<rect width="${W}" height="${H}" fill="#0a2f52"/>
<g stroke="#1a1a1a" stroke-width=".7">${land}</g><g stroke="#0e2a22" stroke-width=".4" opacity=".88">${dots}</g>
${title}<text x="44" y="${subY}" font-size="28" font-weight="600" fill="#9cc2dd">${esc(s.sub)}</text>
<text x="${inIndia ? 44 : W - 44}" y="68" text-anchor="${inIndia ? 'start' : 'end'}" font-size="28" font-weight="800" fill="#fff">MAPS<tspan fill="#4de3ff">MANIA</tspan></text>
${legend}</svg>`;
}

// ---------------------------------------------------------------- draw or check
const sha = (...parts) => parts.reduce((h, p) => h.update(p), createHash('sha256')).digest('hex').slice(0, 16);
const geoHash = sha(readFileSync(file('data/world.geo.json')), readFileSync(file('data/india/states.geo.json')));
const png = id => file(`pictures/${id}.png`), pngHash = id => existsSync(png(id)) ? sha(readFileSync(png(id))) : null;
const hashes = Object.fromEntries(Object.entries(specs).map(([id, s]) => [id, sha(JSON.stringify([DESIGN, geoHash, s]))]));
const old = existsSync(file('pictures/manifest.json')) ? json('pictures/manifest.json') : {};
const stale = Object.keys(specs).filter(id => old[id]?.[0] !== hashes[id] || old[id][1] !== pngHash(id));
const extra = ['', 'map/', 'india/'].flatMap(d => existsSync(file(`pictures/${d}`)) ? readdirSync(file(`pictures/${d}`)).filter(f => f.endsWith('.png')).map(f => d + f.slice(0, -4)) : []).filter(id => !specs[id]);

if (process.argv.includes('--check')) {
  if (stale.length || extra.length) {
    console.error(`error: preview pictures are out of date${stale.length ? `; to redraw: ${stale.join(', ')}` : ''}${extra.length ? `; to delete: ${extra.join(', ')}` : ''}\nSee the top of scripts/build-pictures.mjs.`);
    process.exit(1);
  }
  console.log(`OK — ${Object.keys(specs).length} preview pictures are up to date.`);
} else if (stale.length) {
  const require = createRequire(import.meta.url), { Resvg } = require('@resvg/resvg-js'), sharp = require('sharp');
  const fonts = d => dirname(require.resolve(`@expo-google-fonts/${d}/package.json`));
  const font = { loadSystemFonts: false, fontFiles: [`${fonts('fraunces')}/900Black/Fraunces_900Black.ttf`, ...['600SemiBold/Outfit_600SemiBold', '800ExtraBold/Outfit_800ExtraBold'].map(f => `${fonts('outfit')}/${f}.ttf`)] };
  for (const id of stale) {
    mkdirSync(dirname(png(id)), { recursive: true });
    writeFileSync(png(id), await sharp(new Resvg(svg(specs[id]), { font }).render().asPng()).png({ palette: true, colours: 64, compressionLevel: 9 }).toBuffer());
  }
  writeFileSync(file('pictures/manifest.json'), JSON.stringify(Object.fromEntries(Object.keys(specs).map(id => [id, [hashes[id], pngHash(id)]])), null, 1).replace(/\[\s+(\S+)\s+(\S+)\s+\]/g, '[$1 $2]') + '\n');
  console.log(`Drew ${stale.length} pictures.`);
} else console.log('Every picture is up to date.');
if (!process.argv.includes('--check') && extra.length) console.warn(`No longer used, delete them: ${extra.join(', ')}`);
