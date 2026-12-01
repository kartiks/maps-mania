#!/usr/bin/env python3
"""Build the committed local data record (data/wb/*.json) from the official
World Bank WDI bulk download (WDI_CSV.zip) — used because api.worldbank.org
rate-limits/WAF-blocks some networks. Same output format as
scripts/fetch-data.mjs (the API-based refresher).

Usage:  python3 scripts/build-snapshot-from-wdi.py /path/to/WDI_CSV.zip
"""
import csv, io, json, pathlib, sys, zipfile, datetime, hashlib

root = pathlib.Path(__file__).resolve().parent.parent
# dataset id -> World Bank indicator code; shared with scripts/fetch-data.mjs and checked against app.js
INDICATORS = json.loads((root / "data/wb/indicators.json").read_text())["indicators"]
outdir = root / "data/wb"; outdir.mkdir(parents=True, exist_ok=True)
z = zipfile.ZipFile(sys.argv[1] if len(sys.argv) > 1 else "/tmp/WDI_CSV.zip")

with z.open("WDICountry.csv") as f:
    countries = list(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")))
real = {r["Country Code"] for r in countries if r["Region"].strip()}  # aggregates have no Region
print(f"{len(real)} real economies (aggregates excluded)")

by_code = {v: k for k, v in INDICATORS.items()}
data = {k: {} for k in INDICATORS}
with z.open("WDICSV.csv") as f:
    reader = csv.reader(io.TextIOWrapper(f, encoding="utf-8-sig"))
    header = next(reader); years = header[4:]
    for row in reader:
        ds = by_code.get(row[3])
        if not ds or row[1] not in real:
            continue
        vals = {y: round(float(v), 4) for y, v in zip(years, row[4:]) if v.strip()}
        if vals: data[ds][row[1]] = vals

fetched = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
manifest = {"source": "World Bank — World Development Indicators (bulk WDI_CSV.zip)", "fetchedAt": fetched, "datasets": {}}
for ds, code in INDICATORS.items():
    years_sorted = sorted({y for v in data[ds].values() for y in v})
    payload = {"id": ds, "code": code, "source": "World Bank WDI", "fetchedAt": fetched,
               "years": years_sorted, "countries": data[ds]}
    text = json.dumps(payload, separators=(",", ":"))
    (outdir / f"{ds}.json").write_text(text)
    latest = years_sorted[-1] if years_sorted else None
    n_latest = sum(1 for v in data[ds].values() if latest in v) if latest else 0
    manifest["datasets"][ds] = {"code": code, "countries": len(data[ds]), "years": [years_sorted[0], latest] if years_sorted else None,
                                "countriesLatestYear": n_latest, "sha256": hashlib.sha256(text.encode()).hexdigest()[:16],
                                "argentina": data[ds].get("ARG", {}).get(latest), "australia": data[ds].get("AUS", {}).get(latest),
                                "fetchedAt": fetched, "via": "bulk"}
    print(f"{ds:14s} {code:18s} countries={len(data[ds]):3d} years={years_sorted[0] if years_sorted else '-'}..{latest} latest_n={n_latest} ARG={manifest['datasets'][ds]['argentina']} AUS={manifest['datasets'][ds]['australia']}")
(outdir / "manifest.json").write_text(json.dumps(manifest, indent=1))
print("Wrote", outdir)
