/**
 * One page per country (/country/<name>/) and per Indian state or union territory
 * (/state/<name>/) with the latest figure on it from every map, its year, rank and source,
 * plus /country/, which lists them all. Used by scripts/build-pages.mjs.
 *
 * A figure is the latest one in the committed record. Where the record has none, the page
 * says "No data"; nothing is estimated or carried over from another place or year.
 */
import { ALL, DATASETS, INDIA_DATASETS, NO_FIGURES, OFF_MAP, esc, fmt, india, mapPath, names, placePath, record, unitFor, world, yl } from './app-config.mjs';

const records = new Map(ALL.map(ds => [ds, record(ds)]));
const CATS = ['People', 'Health', 'Economy', 'Society', 'Planet', 'Curiosities'];

/** The latest figure for a place: {value, year, rank} or null. */
function latest(ds, place) {
  const { byYear, years } = records.get(ds);
  // All years in the record, also those before or after the span the map's slider covers.
  const year = Object.keys(byYear).map(Number).sort((a, b) => b - a).find(y => byYear[y].has(place));
  if (year == null) return null;
  const value = byYear[year].get(place), all = [...byYear[year].values()];
  if (ds.discrete) return { value, year, rank: `Same as ${all.filter(v => v === value).length - 1} of ${all.length - 1} others` };
  // Outside the slider's span only a few places have a figure, so a rank would mislead.
  if (!years.includes(year)) return { value, year, rank: `${year > years.at(-1) ? 'Newer' : 'Older'} than the years on the map, so not ranked` };
  const above = all.filter(v => v > value).length, equal = all.filter(v => v === value).length;
  return { value, year, rank: `#${above + 1}${equal > 1 ? ' (shared)' : ''} of ${all.length}` };
}
const figure = (ds, v) => ds.discrete ? esc(fmt(v, ds).replace(/^— /, '')) : `${esc(fmt(v, ds))} <small>${esc(unitFor(v, ds))}</small>`;

function mapLink(ds, place, year) {
  const r = records.get(ds), q = new URLSearchParams();
  if (r.years.length > 1 && year !== r.start && r.years.includes(year)) q.set('year', year);
  q.set(ds.type === 'in' ? 'state' : 'country', place.replace(/^IN-/, ''));
  return `<a href="${esc(mapPath(ds) + '?' + q)}">${ds.icon} ${esc(ds.label)}</a>`;
}
const table = (caption, head, rows) => `<div class="tablewrap place-table"><table><caption>${caption}</caption><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

/** Why a figure is missing, where that is known: the site's own lists leave out places too small to draw. */
const missing = (ds, place) => ds.type === 'curated' && OFF_MAP[place] ? 'Not on this map’s list' : `No data${records.get(ds).note ? '<small>See the notes below</small>' : ''}`;
function dataTables(datasets, place, found) {
  return CATS.map(cat => {
    const list = datasets.filter(d => d.cat === cat && d.type !== 'points');
    if (!list.length) return '';
    return table(cat, ['Map', 'Figure', 'Year'], list.map(ds => {
      const f = found.get(ds);
      return `<tr><th scope="row">${mapLink(ds, place, f?.year)}<small>${esc(ds.source)}</small></th>`
        + (f ? `<td><b>${figure(ds, f.value)}</b><small>${f.rank}</small></td><td>${yl(f.year, ds)}</td>` : `<td class="none">${missing(ds, place)}</td><td class="none">—</td>`) + '</tr>';
    }));
  }).join('');
}
/** Megacities, airports, eruptions and meteorites belong to a country; earthquakes are recorded by place only. */
function dotTable(place) {
  const layers = DATASETS.filter(d => d.type === 'points');
  return table('Places on the dot maps', ['Map', 'On the list', 'Year'], layers.map(ds => {
    const { events, years } = records.get(ds), byCountry = events.every(e => e.c), mine = events.filter(e => e.c === place).sort((a, b) => ds.ptVal(b) - ds.ptVal(a));
    const cell = !byCountry ? '<td class="none">Not sorted by country: see the map</td>'
      : mine.length ? `<td><ul>${mine.map(e => `<li>${esc(e.n)}, <b>${esc(ds.ptValFmt(ds.ptVal(e)))}</b>${years.length > 1 ? ` (${e.y})` : ''}</li>`).join('')}</ul></td>` : '<td class="none">None on this list</td>';
    return `<tr><th scope="row"><a href="${mapPath(ds)}">${ds.icon} ${esc(ds.label)}</a><small>${esc(ds.source)}</small></th>${cell}<td>${years.length > 1 ? `${years[0]}–${years.at(-1)}` : years[0]}</td></tr>`;
  }));
}

const inIndia = place => place.startsWith('IN-');
/** The figures named in a page's description, in words that fit mid-sentence. */
const LEAD = { population: 'population', gdpCap: 'GDP per person', lifeExpect: 'life expectancy', 'in-population': 'population', 'in-incomePC': 'income per person', 'in-literacy': 'literacy rate' };
function page(place) {
  const state = inIndia(place), name = names[place], datasets = state ? INDIA_DATASETS : DATASETS.filter(d => d.type !== 'points');
  const found = new Map(datasets.map(ds => [ds, latest(ds, place)]).filter(([, f]) => f));
  const facts = [...found].filter(([ds]) => LEAD[ds.id]).map(([ds, f]) => `${LEAD[ds.id]} ${fmt(f.value, ds)} (${yl(f.year, ds)})`);
  const notes = state ? datasets.filter(ds => records.get(ds).note).map(ds => `<p><b>${esc(ds.label)}:</b> ${esc(records.get(ds).note)}</p>`).join('') : '';
  const kind = state ? (india.features.find(f => f.id === place).properties.type === 'UT' ? 'union territory' : 'state') : '';
  return {
    path: placePath(place),
    title: `${name} in data${state ? ', from official statistics' : ''} | Maps Mania`,
    description: `The latest figures Maps Mania holds on ${name}${state ? `, ${kind === 'state' ? 'a state' : 'a union territory'} of India` : ''}, each with its year and source${facts.length ? `: ${facts.join(', ')}` : ''}.`,
    picture: state ? 'india/population' : 'home', alt: state ? 'Map of India by state' : 'World map coloured by population',
    body: `<main class="section place"><p class="crumbs"><a href="${mapPath(state ? INDIA_DATASETS[0] : DATASETS[0])}?${state ? 'state' : 'country'}=${place.replace(/^IN-/, '')}">← ${esc(name)} on the map</a> <a href="/country/">All countries and states</a></p>
<div class="sec-head"><h1>${esc(name)} in data</h1><p>The latest figure on ${esc(name)} from every map on the site: ${found.size} of ${datasets.length} have one. Ranks count from the highest value among places with data for that year.</p>${place === 'IND' ? '<p>For its 28 states and 8 union territories, see <a href="/country/#states">their own pages</a> or <a href="/india/population/">the India map</a>.</p>' : ''}</div>
${dataTables(datasets, place, found)}${state ? '' : dotTable(place)}
${notes ? `<details class="place-notes"><summary>Notes on these figures</summary>${notes}</details>` : ''}
<div class="honest">⚠️ “No data” means the source has no value for ${esc(name)}, not zero.${OFF_MAP[place] ? ` ${esc(name)} is too small to draw on the world map, and the lists put together for this site leave out such places: “Not on this map’s list” means just that.` : ''} Sources marked curated or approximate are rounded. World Bank figures come from the site’s saved record, so the map can show a newer or revised one after it checks with the World Bank. <a href="/#sources">All sources</a></div>
</main>`,
  };
}

export function placePages() {
  const has = place => (inIndia(place) ? INDIA_DATASETS : DATASETS).some(ds => ds.type !== 'points' && latest(ds, place));
  const byName = (a, b) => names[a].localeCompare(names[b], 'en');
  const countries = Object.keys(names).filter(p => !inIndia(p) && has(p)).sort(byName), states = india.features.map(f => f.id).sort(byName);
  const bare = world.features.map(f => f.id).filter(p => !has(p)).sort().join();
  if (bare !== [...NO_FIGURES].sort().join()) throw new Error(`app.js NO_FIGURES should list the places on the map without any data: ${bare}`);
  if (countries.length < world.features.length - 5 || states.length !== 36) throw new Error(`place pages: only ${countries.length} countries and ${states.length} states have data`);
  const list = places => `<ul class="place-list">${places.map(p => `<li><a href="${placePath(p)}">${esc(names[p])}</a></li>`).join('')}</ul>`;
  return [{
    path: '/country/', title: 'Countries and Indian states in data | Maps Mania', picture: 'home', alt: 'World map coloured by population',
    description: `A page of data for each of ${countries.length} countries and territories and India’s ${states.length} states and union territories, with the latest figure from every map, its year and its source.`,
    body: `<main class="section place"><p class="crumbs"><a href="/">← Back to the map</a></p><div class="sec-head"><h1>Countries in data</h1><p>One page for each, with the latest figure from every map, its year and its source.</p></div>${list(countries)}
<div class="sec-head" id="states"><h2>India’s states and union territories</h2></div>${list(states)}</main>`,
  }, ...countries.map(page), ...states.map(page)];
}
