#!/usr/bin/env node
/**
 * Refresh the committed local data record (data/wb/*.json) from the World
 * Bank API — properly paginated (the old in-browser fetch read only page 1
 * and silently dropped countries), aggregate-filtered, and validated
 * (Argentina/Australia/India must be present or the script fails loudly
 * instead of shipping a map with missing countries).
 *
 *   node scripts/fetch-data.mjs            # refresh all datasets
 *   node scripts/fetch-data.mjs population # refresh one
 *
 * The website itself does NOT depend on this: it reads data/wb/*.json first
 * and only revalidates against the API in the background (see app.js).
 * If api.worldbank.org is unreachable/WAF-blocked on your network, build the
 * same files from the official bulk download instead:
 *   python3 scripts/build-snapshot-from-wdi.py WDI_CSV.zip
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Dataset ids, indicator codes and the aggregate blocklist live in one file,
// shared with scripts/build-snapshot-from-wdi.py and checked against app.js
// by scripts/check-data.mjs.
const LIST = JSON.parse(readFileSync(new URL('../data/wb/indicators.json', import.meta.url), 'utf8'));
const INDICATORS = LIST.indicators;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getJson(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'MapsMania-DataSync/1.0' } });
    const t = await r.text();
    if (r.ok && t.trim().startsWith('[')) return JSON.parse(t);
    console.warn(`  retry ${i + 1}: HTTP ${r.status} (API may be rate-limiting)`);
    await sleep(1500 * (i + 1));
  }
  throw new Error(`World Bank API unreachable for ${url} — keep the existing snapshot, or use the bulk-download builder (see header).`);
}
// Aggregates (WDICountry.csv rows with no Region). Indicator responses can't
// be trusted for region info, so filter by code.
const AGG = new Set(LIST.aggregates);
async function fetchIndicator(code) {
  const countries = {}; let page = 1, pages = 1;
  do {
    const [meta, rows] = await getJson(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=1000&page=${page}&date=1960:${new Date().getFullYear()}`);
    pages = meta.pages;
    for (const row of rows || []) {
      if (!row.countryiso3code || row.countryiso3code.length !== 3 || AGG.has(row.countryiso3code) || row.value == null || !isFinite(+row.value)) continue;
      (countries[row.countryiso3code] ??= {})[row.date] = Math.round(row.value * 10000) / 10000;
    }
    page++;
  } while (page <= pages);
  return countries;
}
const wbFile = name => new URL(`../data/wb/${name}`, import.meta.url);
mkdirSync(wbFile(''), { recursive: true });
const manifest = existsSync(wbFile('manifest.json')) ? JSON.parse(readFileSync(wbFile('manifest.json'), 'utf8')) : { datasets: {} };
const only = process.argv[2];
if (only && !INDICATORS[only]) throw new Error(`unknown dataset "${only}" — ids are listed in data/wb/indicators.json`);
for (const [id, code] of Object.entries(INDICATORS)) {
  if (only && only !== id) continue;
  process.stdout.write(`${id} (${code})… `);
  const countries = await fetchIndicator(code);
  // Truncation guard against the committed record: same key countries, similar coverage.
  const prev = existsSync(wbFile(`${id}.json`)) ? JSON.parse(readFileSync(wbFile(`${id}.json`), 'utf8')).countries : null;
  if (prev) {
    for (const must of ['ARG', 'AUS', 'IND']) if (prev[must] && !countries[must]) throw new Error(`${id}: ${must} missing — refusing to write an incomplete snapshot`);
    const n = Object.keys(countries).length, before = Object.keys(prev).length;
    if (n < 0.9 * before) throw new Error(`${id}: only ${n} countries (record has ${before}) — refusing to write an incomplete snapshot`);
  } else if (!countries.IND) throw new Error(`${id}: IND missing — refusing to write an incomplete snapshot`);
  const years = [...new Set(Object.values(countries).flatMap(v => Object.keys(v)))].sort();
  const fetchedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const text = JSON.stringify({ id, code, source: 'World Bank WDI', fetchedAt, years, countries });
  writeFileSync(wbFile(`${id}.json`), text);
  const latest = years.at(-1), sha = createHash('sha256').update(text).digest('hex').slice(0, 16);
  manifest.datasets[id] = {
    code, countries: Object.keys(countries).length, years: [years[0], latest],
    countriesLatestYear: Object.values(countries).filter(v => latest in v).length, sha256: sha,
    argentina: countries.ARG?.[latest] ?? null, australia: countries.AUS?.[latest] ?? null, fetchedAt, via: 'api',
  };
  console.log(`${Object.keys(countries).length} countries, ${years[0]}–${latest}, sha ${sha}`);
}
manifest.source = 'World Bank — World Development Indicators (bulk WDI_CSV.zip and/or API; see per-dataset "via")';
if (!only) manifest.fetchedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z'); // per-dataset dates live in datasets[id].fetchedAt
writeFileSync(wbFile('manifest.json'), JSON.stringify(manifest, null, 1));
console.log('Done. Commit data/wb/ (including manifest.json) to publish the refreshed record.');
