# 🌍 Maps Mania
Interactive world maps and dot layers: population, GDP, CO₂, coffee, Nobel laureates, Olympic medals, languages, birds, earthquakes, volcanoes, time zones, driving side, highest peaks, lakes, nuclear power & more — with timelines (77 datasets).

## Run
No build step. Serve statically (required — browsers block local data files over `file://`):
```bash
python3 -m http.server 8000
# open http://localhost:8000
```
Everything the map needs is in the repo (D3 is vendored in `vendor/`), so it also
works offline. Only the web fonts come from Google Fonts; without them the page
falls back to system fonts.

## How data works (saved record + background update)
1. The map renders **immediately from the committed record** in `data/wb/*.json`
   (World Bank WDI, built from the official bulk download — see `data/README.md`).
   It can never show a half-downloaded country list.
2. In the background the app asks `api.worldbank.org` for the most recent years
   only (about 6 years before the record's latest year, up to the current year —
   usually one request), with aggregates excluded, a coverage check against the
   record, and a 30 s timeout. If the API has newer or revised values, the map
   updates in place and keeps just those values as a small patch in
   `localStorage`. Each dataset is checked at most every 12 hours per browser;
   the status line under the map title tells you which happened. Revisions to
   older years arrive when maintainers refresh the committed record (step 3).
3. Maintainers refresh the committed record with `node scripts/fetch-data.mjs`
   (or `python3 scripts/build-snapshot-from-wdi.py WDI_CSV.zip`) and commit
   `data/wb/`, including `manifest.json`, which both scripts update. After a
   `population` refresh, also re-run `python3 scripts/build-curated-extra.py`
   (Olympic medals per million use it) and commit `data/curated-extra.js`.

Curated country snapshots (no timeline) live in `data/curated-extra.js` (38 maps).
Five of them are computed from public datasets by `scripts/build-sourced.py`
(median age, highest peak, coastline, lakes, dinosaur localities); the rest are
curated lists in `scripts/build-curated-extra.py`. Provenance for every dataset is
in `data/README.md`.

## Map boundaries
- World: Natural Earth, vendored in `data/world.geo.json` (180 features, including
  Argentina and Australia). Kosovo is `XKX` to match the World Bank; Somaliland
  (`SOL`), Northern Cyprus (`CYN`) and Antarctica carry no curated data.
- The ocean is drawn once in a fixed colour and is never recoloured by data:
  `#bfe0ee` in the base styles, `#0a2f52` in the Deep Ocean Glass theme the site
  ships with. "No data" is a hatched grey, distinct from both.
- **India is depicted as per the Government of India / Survey of India**:
  full J&K (incl. PoK/Gilgit-Baltistan), Ladakh (incl. Aksai Chin), Arunachal —
  dissolved from `data/india-states-official.geojson` by `scripts/build-india-world.py`.
- Microstates (Singapore, Bahrain, most Caribbean and Pacific island states) are
  too small for this 1:110m map: they appear in the table where a source covers
  them, but not on the map.

## Using the map
- Ctrl/⌘ + scroll, or a trackpad pinch, zooms; drag pans; a plain scroll wheel
  scrolls the page. On touch screens, pinch with two fingers.
- Keyboard: dataset buttons, the country search (with suggestions) and every
  table row are focusable — press Enter on a row to spotlight that country.
- Datasets with a time series show the year slider + Play (Play stops at the
  latest year; scrubbing pauses it; ⏭ jumps to latest). Single-year snapshots
  hide the slider and show a "Timeline unavailable" notice instead.

## Checks
```bash
node scripts/check-data.mjs
```
Validates map ids, World Bank records against `data/wb/indicators.json` and
`manifest.json`, curated values and category labels, related-fact pairs and point
layers. CI (`.github/workflows/check.yml`) runs it on every pull request, along
with syntax checks and a check that `data/curated-extra.js` matches its builder.

## Adding a dataset
- **World Bank indicator:** add `id: code` to `data/wb/indicators.json`, add an
  entry to `DATASETS` in `app.js` with `type:'wb'` and the same `code`, then run
  `node scripts/fetch-data.mjs <id>` and commit `data/wb/<id>.json` + `manifest.json`.
- **Curated snapshot:** add a `{iso3: value}` map to `scripts/build-curated-extra.py`
  (and to `MAPS` there; list it in `FULL_COV` if a missing country means 0), run
  `python3 scripts/build-curated-extra.py`, then add a `DATASETS` entry with
  `type:'curated', map:'<name>'`. For categories, add `discrete` colours and a
  `LABELS` entry in `app.js`. Cite the source in `data/README.md` and `index.html`.
- **Dot layer:** add records in `scripts/build-points.py` (or a JSON file like
  `data/earthquakes.json`) and a `type:'points'` entry modelled on the existing ones.
- Run `node scripts/check-data.mjs` before committing.

## Files
- `index.html` — structure, explorer, sources
- `style.css` — design; `themes/theme-abyss.css` — the Deep Ocean Glass look loaded on top
- `app.js` — dataset config, D3 choropleth + dot layers, globe toggle, background refresh, timeline, rankings, spotlight
- `vendor/d3-7.9.0.min.js` — D3 (ISC licence, `vendor/d3-LICENSE`), taken from the npm package after checking its published integrity hash
- `data/curated-extra.js` — curated snapshots, generated by `scripts/build-curated-extra.py`
- `data/curated-sourced.json` — values computed by `scripts/build-sourced.py` (input to the above)
- `data/points.js` — dot layers (eruptions, megacities, airports, meteorites), generated by `scripts/build-points.py`
- `data/earthquakes.json` — M6+ quakes snapshot, generated by `scripts/build-earthquakes.py`
- `data/wb/` — World Bank record, `indicators.json` (dataset ids, codes, aggregate blocklist) and `manifest.json`
- `data/` — boundaries and provenance (`data/README.md`)
- `scripts/` — `fetch-data.mjs` (API refresh), `build-snapshot-from-wdi.py` (bulk refresh), `build-sourced.py`, `build-curated-extra.py`, `build-points.py`, `build-earthquakes.py`, `build-india-world.py` (official India outline), `check-data.mjs`

## Licence
Code: MIT (see `LICENSE`). Data and vendored libraries keep their own licences and
attribution requirements — see `NOTICE.md`.
