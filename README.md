# 🌍 Maps Mania
Interactive world maps and dot layers: population, GDP, CO₂, coffee, Nobel laureates, Olympic medals, languages, birds, earthquakes, volcanoes, time zones, driving side, highest peaks, lakes, nuclear power & more — with timelines (77 datasets). Plus an **India view**: the 36 states and union territories, from official statistics (48 datasets).

## Run
Serve statically (required — browsers block local data files over `file://`):
```bash
python3 -m http.server 8000
# open http://localhost:8000
```
Everything the map needs is in the repo (D3 is vendored in `vendor/`), so it also
works offline. To open map addresses such as `/map/population/` directly, or to
reload one, first run `node scripts/build-pages.mjs` (no packages needed; see
[Addresses and link previews](#addresses-and-link-previews)). Only the web fonts
come from Google Fonts; without them the page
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
   (Olympic medals per million use it) and commit `data/curated-extra.js`. Then redraw
   the preview pictures (see [Addresses and link previews](#addresses-and-link-previews)).

Curated country snapshots (no timeline) live in `data/curated-extra.js` (38 maps).
Five of them are computed from public datasets by `scripts/build-sourced.py`
(median age, highest peak, coastline, lakes, dinosaur localities). Nobel laureates are
counted by country of birth by `scripts/build-nobel.py` (`data/nobel.json`). The rest are
curated lists in `scripts/build-curated-extra.py`. Provenance for every dataset is
in `data/README.md`.

## Map boundaries
- World: Natural Earth, vendored in `data/world.geo.json` (180 features, including
  Argentina and Australia). Kosovo is `XKX` to match the World Bank; Somaliland
  (`SOL`), Northern Cyprus (`CYN`) and Antarctica carry no curated data.
- The ocean is drawn once in a fixed colour and is never recoloured by data:
  `--sea` in `themes/theme-night.css`. "No data" is a hatched grey, distinct from both.
- On the dark map more is brighter: `numberScale()` in `app.js` turns pale-to-deep colours
  round. The red-to-green maps instead run from orange to teal, with the palest colour in the
  middle. On maps with a log scale (and growth maps) the most extreme places share the end
  colour, and the legend then says "or less" or "or more".
- **India is depicted as per the Government of India / Survey of India**:
  full J&K (incl. PoK/Gilgit-Baltistan), Ladakh (incl. Aksai Chin), Arunachal —
  dissolved from `data/india-states-official.geojson` by `scripts/build-india-world.py`.
- Microstates (Singapore, Bahrain, most Caribbean and Pacific island states) are
  too small for this 1:110m map: they appear in the table, rankings and search
  where a source covers them, but not on the map. Their names are in `OFF_MAP` in
  `app.js`; the data check fails if a place in the data has no name.

## India view
The **🌍 World / 🇮🇳 India** switch above the explorer (or `?view=india` in the
address) swaps the world map for India's 28 states and 8 union territories, drawn
in the Lambert conformal conic projection Survey of India maps use, with the
neighbouring countries shown flat for context. Forty-eight datasets, all computed from
official publications by `scripts/build-india.py` into `data/india/`:

| Dataset | Source | Years |
|---|---|---|
| Population, sex ratio, literacy, urban share | Census of India 2011, Primary Census Abstract | 2011 |
| Religion (Hindus, Muslims, Christians, Sikhs, Buddhists) | Census of India 2011, Table C-01 | 2011 |
| Hindi as mother tongue | Census of India 2011, Table C-16 | 2011 |
| Infant mortality, birth rate, death rate, natural growth | Sample Registration System bulletins | 2014–2024 |
| Income per person (per capita NSDP, current prices) | Economic Survey 2025-26, Statistical Appendix | 2011-12 – 2024-25 |
| Unemployment, labour force participation (all, women) | Periodic Labour Force Survey annual reports | 2017-18 – 2023-24 |
| Household spending per person (rural, urban) | Household Consumption Expenditure Survey fact sheets | 2022-23, 2023-24 |
| Multidimensional poverty | NITI Aayog, National MPI: A Progress Review 2023 | 2015-16, 2019-21 |
| Forest cover | India State of Forest Report 2023 | 2023 |
| Renewable power capacity | MNRE, Renewable Energy Statistics 2024-25 | 2017-18 – 2024-25 |
| Family & fertility: fertility rate, child marriage, family planning, unmet need | National Family Health Survey (NFHS-6 fact sheets, with their NFHS-5 figures) | 2019-21, 2023-24 |
| Health: births in a facility, caesarean births, child vaccination, stunting, wasting, underweight, exclusive breastfeeding, high blood sugar and blood pressure (women, men), overweight women, men's tobacco and alcohol use, health insurance | NFHS, as above | 2019-21, 2023-24 |
| Women & society: women with 10+ years of school, women and men online, women with a mobile phone or bank account, spousal violence | NFHS, as above | 2019-21, 2023-24 |

Boundaries: DataMeet India `States/Admin2` (CC BY 4.0), which follows the Survey
of India outline. States created after a source's year (Telangana 2014, Ladakh
2019) are handled as `data/README.md` describes — never by guessing. There is no
live API for these sources, so the India view shows the saved record only.

To rebuild (downloads ~300 MB of source files and checks each one's md5):
```bash
pip install shapely pyshp openpyxl pdfplumber
python3 scripts/build-india.py
```

## Using the map
- The world opens as a globe that turns to face India, or the country in the link. Drag it, or
  swipe sideways on a touch screen; the ◀ ▶ buttons turn it by a sixth, and a country picked in the
  search or the table comes to the front. **Flat map** shows the whole world at once, and is
  remembered for the next visit. People who ask their device for less motion get no turning.
- **Start the race** shows the leading countries (or states) as bars that overtake each other year
  by year, under a map that keeps one colour scale. The country in the spotlight always runs. The
  button is there on maps where every year covers enough places and the leaders have no long
  gaps (`racePlan()` in `app.js`).
- **Guess the map** shows five world maps without their names, with four answers each, a hint in
  words and a score at the end. It plays on the flat map, where the whole pattern shows at once, and
  in one set of colours. Leaving it brings back the map, year, globe and place on the page from before;
  **Open this map** goes to the map of the question instead.
  The maps it asks about are listed in `QUIZ` in `app.js`, in families that look alike: a map never
  stands beside a wrong answer from its own family.
- Ctrl/⌘ + scroll, or a trackpad pinch, zooms; drag pans; a plain scroll wheel
  scrolls the page. On touch screens, pinch with two fingers.
- Keyboard: dataset buttons, the country search (with suggestions) and every
  table row are focusable — press Enter on a row to spotlight that country.
- Datasets with a time series show the year slider + Play (Play stops at the
  latest year; scrubbing pauses it; ⏭ jumps to latest). Single-year snapshots
  hide the slider and show a "Timeline unavailable" notice instead.

- On phones and tablets (under 1050px), picking a country opens its details in a
  card over the bottom of the screen, with the map still in view above it. Close
  it with ✕ or Esc.
- **Share** copies a link to the map, year and country on show, or opens the
  phone's own share menu.
- **Compare two countries** (or two Indian states): pick a country, then name another
  under the map. Both go on one chart over the years. A dashed stretch means there
  are no figures in between. Where there is only one year of figures, it shows the two
  values instead. Dot maps can't be compared.
- **All data for …** in a country's details opens its own page, with the latest
  figure for it from every map, and the year and source of each.

## Addresses and link previews
Every map has its own address, built from its label:

| Address | Opens |
|---|---|
| `/map/gdp-per-capita/` | World view, that map, latest year |
| `/map/gdp-per-capita/?year=1990&country=JPN` | …in 1990 with Japan in the spotlight (ISO 3-letter code) |
| `/map/gdp-per-capita/?country=IND&compare=CHN` | …with India and China on one chart |
| `/india/literacy-rate/?state=KL` | India view, Kerala in the spotlight (ISO 3166-2:IN code) |
| `/country/japan/`, `/state/kerala/` | The latest figure for that place from every map; `/country/` lists them all |
| `/map/`, `/india/` | A list of every world map, and of every map of India |
| `/?view=india` | India view (older links) |

The address follows what the visitor picks. Chat apps and search engines read a
page's title, description and picture without running `app.js`, so each map also has
a page of its own: `scripts/build-pages.mjs` writes `index.html` again as
`map/<slug>/index.html` or `india/<slug>/index.html` with that map's details in the
head, and its name, table and source in the body, so the figures can be found and read
without JavaScript. It also writes the country and state pages (`scripts/place-pages.mjs`), which are
plain tables that work without JavaScript. The build also writes the two lists of maps and `sitemap.xml`,
which `robots.txt` points search engines to. None of these pages are committed. Vercel runs the script on every deployment
(`vercel.json`), and CI runs it on every pull request.

The preview pictures in `pictures/` are committed. CI fails when one no longer
matches the data, so redraw them after changing a dataset or its colours:
```bash
npm install --no-save @resvg/resvg-js sharp @expo-google-fonts/red-hat-display @expo-google-fonts/red-hat-text
node scripts/build-pictures.mjs   # draws only the ones that changed
```
Changing a dataset's label changes its address. To keep old links working, add
`slug:'the-old-slug'` to the dataset in `app.js`.

## Checks
```bash
node scripts/check-data.mjs
node scripts/build-pages.mjs
node scripts/check-pages.mjs
node scripts/build-pictures.mjs --check
```
Validates map ids, World Bank records against `data/wb/indicators.json` and
`manifest.json`, curated values and category labels, related-fact pairs and point
layers. CI (`.github/workflows/check.yml`) runs it on every pull request, along
with syntax checks, a build and check of all pages (one main heading each, own title, description and address, no dead
links, all in the sitemap), and checks that `data/curated-extra.js`
and the preview pictures match what they are built from.

## Adding a dataset
- **India dataset:** add a builder to `scripts/build-india.py` that writes
  `data/india/<rec>.json` (`{"id", "source", "note", "years", "states": {"IN-XX": {"2024": value}}}`,
  keyed by ISO 3166-2:IN codes), then add an entry to `INDIA_DATASETS` in `app.js`
  with `type:'in'`, an id starting `in-` and `rec:'<rec>'` (`fy:true` for fiscal
  years). Cite the source in `data/README.md`, `NOTICE.md` and `index.html`.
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
- Then draw its preview picture (`scripts/build-pictures.mjs`, above) and run the
  checks before committing.

## Files
- `index.html` — structure, explorer, sources
- `style.css` — layout; `themes/theme-night.css` — the Night globe look (colours, type) loaded on top
- `app.js` — dataset config, D3 choropleth + dot layers, globe, background refresh, timeline, race, game, rankings, spotlight
- `vendor/d3-7.9.0.min.js` — D3 (ISC licence, `vendor/d3-LICENSE`), taken from the npm package after checking its published integrity hash
- `data/curated-extra.js` — curated snapshots, generated by `scripts/build-curated-extra.py`
- `data/curated-sourced.json` — values computed by `scripts/build-sourced.py` (input to the above)
- `data/points.js` — dot layers (eruptions, megacities, airports, meteorites), generated by `scripts/build-points.py`
- `data/earthquakes.json` — M6+ quakes snapshot, generated by `scripts/build-earthquakes.py`
- `data/wb/` — World Bank record, `indicators.json` (dataset ids, codes, aggregate blocklist) and `manifest.json`
- `data/` — boundaries and provenance (`data/README.md`)
- `pictures/` — the preview picture of each map, drawn by `scripts/build-pictures.mjs`
- `vercel.json` — tells Vercel to run `scripts/build-pages.mjs` and serve the folder
- `scripts/` — `build-pages.mjs` (a page per map), `build-pictures.mjs` (preview pictures), `place-pages.mjs` (a page per country and state, called by `build-pages.mjs`), `check-pages.mjs` (checks the built pages), `app-config.mjs` (runs parts of `app.js` for these), `fetch-data.mjs` (API refresh), `build-snapshot-from-wdi.py` (bulk refresh), `build-sourced.py`, `build-curated-extra.py`, `build-points.py`, `build-earthquakes.py`, `build-india-world.py` (official India outline), `check-data.mjs`

## Licence
Code: MIT (see `LICENSE`). Data and vendored libraries keep their own licences and
attribution requirements — see `NOTICE.md`.
