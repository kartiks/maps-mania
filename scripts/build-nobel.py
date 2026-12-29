#!/usr/bin/env python3
"""Build data/nobel.json — Nobel laureates counted by country of birth, in today's borders.

Source: the Nobel Prize API v2.1 (Nobel Prize Outreach, https://api.nobelprize.org/2.1/laureates, CC0).
Birthplace is used because the API gives it for every country on the same basis; it has no nationality.

  * Each person counts once, however many prizes they have. All prizes count, economics included.
  * Organisations have no birthplace, so they are left out.
  * "Today's borders" is the API's countryNow field, with the few corrections in FIXES below.

Usage:
  python3 scripts/build-nobel.py                         # download the current list
  python3 scripts/build-nobel.py --file laureates.json   # use a saved copy of the API's reply
  python3 scripts/build-nobel.py --file laureates.json --retrieved 2026-12-18
Then run scripts/build-curated-extra.py, which merges the counts into data/curated-extra.js.
"""
import argparse, collections, datetime, json, pathlib, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/nobel.json"
URL = "https://api.nobelprize.org/2.1/laureates?limit=5000"

# laureate id: (name, country the API gives, country used here, why)
FIXES = {
    "389": ("H. Gobind Khorana", "India", "PAK", "his nobelprize.org biography puts Raipur, the village, in today's Pakistan"),
    "833": ("Martti Ahtisaari", "Finland", "RUS", "Viipuri is today's Vyborg, Russia"),
    "142": ("Georges Charpak", "Poland", "UKR", "Dabrowica is today's Dubrovytsia, Ukraine"),
    "1004": ("Abdulrazak Gurnah", None, "TZA", "born in Zanzibar"),
    "1046": ("James A. Robinson", None, "GBR", "born in England"),
    "1052": ("John M. Martinis", None, "USA", "born in California"),
}
# API country names that differ from the names in data/world.geo.json
NAMES = {
    "USA": "USA", "Scotland": "GBR", "Northern Ireland": "GBR", "the Netherlands": "NLD",
    "North Macedonia": "MKD", "Guadeloupe, France": "FRA",
    # too small for the map, so listed in the table and the search only
    "Saint Lucia": "LCA", "Faroe Islands (Denmark)": "FRO",
}

ap = argparse.ArgumentParser()
ap.add_argument("--file", type=pathlib.Path, help="saved reply of the API instead of a download")
ap.add_argument("--retrieved", default=datetime.date.today().isoformat(), help="date the list was downloaded")
args = ap.parse_args()

if args.file:
    data = json.loads(args.file.read_text())
else:
    req = urllib.request.Request(URL, headers={"User-Agent": "maps-mania-data-build/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = json.loads(r.read())
laureates = data["laureates"]
if len(laureates) != data["meta"]["count"]:
    sys.exit(f"got {len(laureates)} of {data['meta']['count']} laureates")

names = {f["properties"]["name"]: f["id"] for f in json.loads((ROOT / "data/world.geo.json").read_text())["features"]}
names.update(NAMES)
counts, orgs, problems = collections.Counter(), 0, []
for l in laureates:
    if "orgName" in l:
        orgs += 1
        continue
    name = l["knownName"]["en"]
    country = l.get("birth", {}).get("place", {}).get("countryNow", {}).get("en")
    if l["id"] in FIXES:
        who, given, iso, _ = FIXES[l["id"]]
        if (name, country) != (who, given):
            problems.append(f"{name} ({l['id']}): the API now says {country!r}, so check the entry in FIXES")
    elif country in names:
        iso = names[country]
    else:
        problems.append(f"{name} ({l['id']}): no map code for birth country {country!r}")
        continue
    counts[iso] += 1
if problems:
    sys.exit("\n".join(problems))

meta = {
    "source": "Nobel Prize API v2.1, api.nobelprize.org",
    "retrieved": args.retrieved,
    "through": max(int(p["awardYear"]) for l in laureates for p in l["nobelPrizes"]),
    "basis": "country of birth, today's borders; each person once; organisations left out",
    "people": sum(counts.values()),
    "organisations": orgs,
}
OUT.write_text(json.dumps({"meta": meta, "countries": dict(sorted(counts.items(), key=lambda x: (-x[1], x[0])))}, indent=1) + "\n")
print(f"Wrote {OUT}: {meta['people']} people from {len(counts)} countries, to {meta['through']}; {orgs} organisations left out")
