# Third-party data and software

The code in this repository is MIT-licensed (see `LICENSE`). The data files and
the vendored library below are **not** covered by that licence; each keeps its
own terms. Detailed provenance per dataset is in `data/README.md`.

## Software
| What | Where | Licence |
|---|---|---|
| D3 v7.9.0 (Mike Bostock and contributors) | `vendor/d3-7.9.0.min.js` | ISC — `vendor/d3-LICENSE` |
| Red Hat Display and Red Hat Text fonts | loaded from Google Fonts, not bundled | SIL Open Font License 1.1 |

## Data bundled in this repository
| Data | Files | Source and licence |
|---|---|---|
| World Development Indicators | `data/wb/*.json` | World Bank — CC BY 4.0. Attribution: "World Bank, World Development Indicators". |
| World boundaries | `data/world.geo.json` | Natural Earth (public domain), via johan/world.geo.json. India's outline replaced as below. |
| India official outline | `data/india-states-official.geojson`, India in `data/world.geo.json` | MIT — AbhinavSwami28/india-official-geojson (uses india-in-data/kashmir and Subhash9325/GeoJson-Data-of-Indian-States). |
| India state and UT boundaries | `data/india/states.geo.json` | DataMeet India community, [`States/Admin2`](https://github.com/datameet/maps/tree/2c0c306a0c786a83876065a62b7b82646d8a639d/States) — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: simplified, rounded, re-keyed to ISO 3166-2:IN codes. |
| India state statistics | `data/india/*.json` | Official statistics of the Government of India: Census of India 2011 and Sample Registration System (Office of the Registrar General & Census Commissioner, India); Economic Survey 2025-26 Statistical Appendix (Ministry of Finance; state Directorates of Economics & Statistics); India State of Forest Report 2023 (Forest Survey of India); Periodic Labour Force Survey and Household Consumption Expenditure Survey (National Statistics Office, Ministry of Statistics and Programme Implementation); National Multidimensional Poverty Index (NITI Aayog); Renewable Energy Statistics (Ministry of New and Renewable Energy); National Family Health Survey NFHS-6 2023-24 and NFHS-5 2019-21 fact sheets (International Institute for Population Sciences for the Ministry of Health and Family Welfare). Figures are derived and attributed here; check each publisher's terms before reuse. |
| M6.0+ earthquakes | `data/earthquakes.json` | U.S. Geological Survey, ANSS Comprehensive Catalog — public domain. |
| Highest point, coastline | `data/curated-sourced.json` → `data/curated-extra.js` | CIA World Factbook (public domain), via factbook/factbook.json (CC0). |
| Nobel laureates by country of birth | `data/nobel.json` → `data/curated-extra.js` | Nobel Prize Outreach, Nobel Prize API v2.1 (api.nobelprize.org) — CC0, subject to the API's terms of use. Changed: counted by country, with seven birthplaces corrected or filled in (see `data/README.md`). |
| Median age | `data/curated-sourced.json` → `data/curated-extra.js` | UN DESA Population Division, World Population Prospects 2024 (CC BY 3.0 IGO), as processed by Our World in Data (CC BY 4.0). |
| Lake counts | same | HydroLAKES v1.0, Messager, M.L., Lehner, B., Grill, G., Nedeva, I., Schmitt, O. (2016), *Nature Communications* 7:13603 — CC BY 4.0 (HydroSHEDS). |
| Dinosaur localities | same | Paleobiology Database (paleobiodb.org) — CC BY 4.0. |
| Mammal species | same | Mammal Diversity Database v2.5 (2026), American Society of Mammalogists, doi:10.5281/zenodo.21654811 — CC BY 4.0. |
| Other curated snapshots | `data/curated-extra.js`, `data/points.js` | Rounded figures and lists compiled from the publishers cited in `data/README.md` and on the site's Sources section (ICO, FAOSTAT, OIV, Kirin, Ethnologue, IUCN Red List, BirdLife, Smithsonian GVP, IANA, WorldStandards, UN-OHRLLS, Olympedia, UNESCO WHC, Freedom House, JuriGlobe, CIA Factbook, IAEA PRIS, UN WUP, ACI, Meteoritical Society, Commonwealth Secretariat, EU/NATO/BRICS/OPEC/G20). Each publisher's terms apply to its figures. |

If you reuse the data, keep these attributions.
