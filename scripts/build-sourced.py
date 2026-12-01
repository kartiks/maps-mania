#!/usr/bin/env python3
"""Build data/curated-sourced.json — country snapshots computed from public
datasets instead of hand-typed numbers:

  medianAge  UN World Population Prospects 2024 (via Our World in Data), 2024 medium variant
  peak       CIA World Factbook "Elevation › highest point" (m)      — factbook/factbook.json, CC0
  coastline  CIA World Factbook "Coastline" (km)                     — same
  lakes      HydroLAKES v1.0 natural lakes >= 10 ha (Lake_type 1), by pour-point country — CC-BY 4.0
  dino       Paleobiology Database collections of non-avian dinosaurs (Dinosauria^Aves), by country
  mammals    Mammal Diversity Database v2.5 native species per country, land and sea — CC-BY 4.0

Usage:
  python3 scripts/build-sourced.py --hydrolakes /path/to/HydroLAKES_points_v10_shp.zip --mdd /path/to/MDD_v2.5_6904species.csv
  python3 scripts/build-sourced.py            # keeps the committed lake and mammal counts (no big downloads)

HydroLAKES_points_v10_shp.zip (78.7 MB): https://data.hydrosheds.org/file/hydrolakes/HydroLAKES_points_v10_shp.zip
Only the points file's attribute table (.dbf) is read; no GIS libraries are needed.
MDD_v2.5_6904species.csv (9.3 MB, md5 533e662fd5b8f66a5f56c191e7efac44):
  https://zenodo.org/records/21654811/files/MDD_v2.5_6904species.csv  (doi:10.5281/zenodo.21654811)
The output is merged into data/curated-extra.js by scripts/build-curated-extra.py.
"""
import argparse, collections, csv, datetime, hashlib, html, io, json, pathlib, re, struct, sys, unicodedata, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/curated-sourced.json"
UA = {"User-Agent": "maps-mania-data-build/1.0"}
NO_DATA = {"ATA", "SOL", "CYN"}  # Antarctica carries no data; Somaliland/N. Cyprus aren't covered by these sources

def get(url, timeout=300):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()

geo_ids = [f["id"] for f in json.loads((ROOT / "data/world.geo.json").read_text())["features"]]

# ---------------------------------------------------------------- names / codes -> map ISO3
wb = json.loads(get("https://api.worldbank.org/v2/country?format=json&per_page=400"))[1]
def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\(.*?\)", "", s).replace("&", "and")
    s = re.sub(r"\b(the|of|republic|rep|islamic|federal|democratic|people's|peoples|kingdom|state|states|united|union)\b", " ", s)
    return re.sub(r"[^a-z]", "", s) or "<empty>"
NAME = {}
for f in json.loads((ROOT / "data/world.geo.json").read_text())["features"]:
    NAME[norm(f["properties"]["name"])] = f["id"]
for c in wb:
    if c["region"]["id"] != "NA":
        NAME.setdefault(norm(c["name"]), c["id"])
NAME.update({  # source spellings that don't normalise onto a map / World Bank name
    "burma": "MMR", "cotedivoire": "CIV", "czechia": "CZE", "eswatini": "SWZ", "timorleste": "TLS",
    "turkey": "TUR", "turkiye": "TUR", "russia": "RUS", "southkorea": "KOR", "northkorea": "PRK",
    "laos": "LAO", "vietnam": "VNM", "syria": "SYR", "iran": "IRN", "egypt": "EGY", "yemen": "YEM",
    "venezuela": "VEN", "bolivia": "BOL", "tanzania": "TZA", "gambia": "GMB", "bahamas": "BHS",
    "macedonia": "MKD", "northmacedonia": "MKD", "serbia": "SRB", "kyrgyzstan": "KGZ", "slovakia": "SVK",
    "palestine": "PSE", "westbank": "PSE", "westernsahara": "ESH", "taiwan": "TWN", "kosovo": "XKX",
    "greenland": "GRL", "falklandislands": "FLK", "newcaledonia": "NCL", "puertorico": "PRI",
    "antarctica": "ATA", "brunei": "BRN", "moldova": "MDA", "capeverde": "CPV", "saintkittsandnevis": "KNA",
})
NAME.pop("<empty>", None)
RAW = {"United States": "USA", "United States of America": "USA", "United Kingdom": "GBR",
       "United Arab Emirates": "ARE", "Democratic Republic of the Congo": "COD", "DRC": "COD",
       "Republic of Congo": "COG", "Republic of the Congo": "COG", "Congo (Brazzaville)": "COG",
       "Cote d'Ivoire": "CIV", "Gaza, Gaza Strip": "PSE-GAZA", "Federated States of Micronesia": "FSM"}
def iso_of(name):
    if not name:
        return None
    name = unicodedata.normalize("NFKD", html.unescape(name)).encode("ascii", "ignore").decode()
    return RAW.get(name) or NAME.get(norm(name))
ISO2 = {c["iso2Code"]: c["id"] for c in wb if c["region"]["id"] != "NA"}
ISO2.update({"UK": "GBR", "TW": "TWN", "EH": "ESH", "FK": "FLK", "GF": "GUF", "TF": "ATF", "AQ": "ATA", "XK": "XKX", "PS": "PSE"})

def keep(m):
    return {i: m[i] for i in geo_ids if i in m and i not in NO_DATA}

# ---------------------------------------------------------------- CIA World Factbook (peak, coastline)
def text(d, *path):
    for p in path:
        if not isinstance(d, dict) or p not in d:
            return None
        d = d[p]
    return d.get("text") if isinstance(d, dict) else d
def number(s, unit=None):
    if not s:
        return None
    s = re.sub(r"<[^>]+>|\(.*?\)", " ", s)
    m = re.search(r"(-?[\d,]+(?:\.\d+)?)\s*" + unit + r"\b", s) if unit else None
    m = m or re.search(r"(-?[\d,]+(?:\.\d+)?)\s*(?:m\b)?\s*$", s.strip())  # some entries omit the unit
    return float(m.group(1).replace(",", "")) if m else None

tree = json.loads(get("https://api.github.com/repos/factbook/factbook.json/git/trees/master?recursive=1"))
paths = [t["path"] for t in tree["tree"] if re.fullmatch(r"[a-z-]+/[a-z]{2}\.json", t["path"])]
with ThreadPoolExecutor(16) as ex:
    docs = list(ex.map(lambda p: json.loads(get("https://raw.githubusercontent.com/factbook/factbook.json/master/" + p)), paths))
peak, coast, gaza_coast = {}, {}, 0
for d in docs:
    gov, g = d.get("Government", {}), d.get("Geography", {})
    nm = text(gov, "Country name", "conventional short form")
    if not nm or nm.lower() == "none":
        nm = text(gov, "Country name", "conventional long form")
    i = iso_of(nm)
    if not i or i in peak:
        continue
    c = text(g, "Coastline")
    ckm = number(c, "km")
    if i == "PSE-GAZA":  # Palestine on the map = West Bank + Gaza Strip
        gaza_coast = ckm or 0
        continue
    h = number(text(g, "Elevation", "highest point"), "m")
    if h is not None:
        peak[i] = int(round(h))
    if ckm is not None:
        coast[i] = int(round(ckm))
if "PSE" in coast:
    coast["PSE"] += int(round(gaza_coast))
# Factbook gives Israel's highest point as Mitspe Shlagim (2,224 m) in the Golan Heights, which this
# map draws as part of Syria; use the highest point within the territory drawn as Israel instead.
PEAK_OVERRIDE = {"ISR": 1208}  # Har Meron
peak.update(PEAK_OVERRIDE)

# ---------------------------------------------------------------- UN WPP 2024 median age (OWID)
med = {}
for r in csv.DictReader(io.StringIO(get("https://ourworldindata.org/grapher/median-age.csv?v=1&csvType=full&useColumnShortNames=true").decode("utf-8"))):
    if r["year"] == "2024":
        code = {"OWID_KOS": "XKX"}.get(r["code"], r["code"])
        v = r["median_age__sex_all__age_all__variant_medium__projected"] or r["median_age__sex_all__age_all__variant_estimates"]
        if v:
            med[code] = round(float(v), 1)

# ---------------------------------------------------------------- PBDB non-avian dinosaur collections
dino = collections.Counter()
for r in csv.DictReader(io.StringIO(get("https://paleobiodb.org/data1.2/colls/list.csv?base_name=Dinosauria%5EAves&show=loc", 600).decode("utf-8"))):
    i = ISO2.get(r["cc"])
    if i:
        dino[i] += 1
dino = {i: dino.get(i, 0) for i in geo_ids}  # no collection in the database = a real 0

# ---------------------------------------------------------------- HydroLAKES natural lakes
# HydroLAKES counts overseas territories under the sovereign state; territories that are their own
# map feature are split out by pour-point box, other overseas lakes are dropped from the metropolitan count.
SPLITS = {
    "Denmark": [("GRL", -75, -10, 59, 84), ("DNK", 7, 16, 54, 58.5)],
    "France": [("GUF", -55, -51, 2, 6.5), ("NCL", 163, 169, -23, -19), ("ATF", 68, 71, -50.5, -48.5), ("FRA", -5.5, 10, 41, 51.5)],
    "United States of America": [("PRI", -68, -65, 17.5, 18.7)],
    "United Kingdom": [("FLK", -62, -57, -53, -51), ("BMU", -65, -64.5, 32, 32.6), ("GBR", -9, 2.5, 49, 61)],
    "Morocco": [("ESH", -17.2, -8.6, 20.7, 27.67)],
}
KEEP_REST = {"United States of America", "Morocco"}
def count_lakes(zpath):
    z = zipfile.ZipFile(zpath)
    with z.open(next(n for n in z.namelist() if n.endswith(".dbf"))) as f:
        nrec, hlen, rlen = struct.unpack("<IHH", f.read(32)[4:12])
        fields, off = {}, 1
        for _ in range((hlen - 33) // 32):
            d = f.read(32)
            fields[d[:11].split(b"\0")[0].decode()] = (off, d[16]); off += d[16]
        f.read(hlen - 32 - 32 * len(fields))
        val = lambda r, k: r[fields[k][0]:fields[k][0] + fields[k][1]].decode("latin-1").strip()
        out = collections.Counter()
        for _ in range(nrec):
            r = f.read(rlen)
            if r[:1] == b"*" or val(r, "Lake_type") != "1":
                continue
            c = val(r, "Country")
            if c in SPLITS:
                lon, lat = float(val(r, "Pour_long")), float(val(r, "Pour_lat"))
                hit = next((m for m, a, b, lo, hi in SPLITS[c] if a <= lon <= b and lo <= lat <= hi), None)
                if hit:
                    out[hit] += 1
                    continue
                if c not in KEEP_REST:
                    continue
            i = iso_of(c)
            if i:
                out[i] += 1
            else:
                print("  HydroLAKES country not matched:", c, file=sys.stderr)
    return {i: out.get(i, 0) for i in geo_ids}  # no natural lake >= 10 ha = a real 0

# ---------------------------------------------------------------- MDD native mammal species
# countryDistribution is the native range (modern introductions aren't listed; long-established ones
# such as the rabbit in Britain are) and includes marine mammals in a country's waters. Counted: living
# wild species recorded there without doubt — entries marked "Country?" and extinct or domesticated
# species are skipped. Island groups MDD lists on their own count for their country when they are part
# of its own territory (a province, region or union territory, or part of one; below); overseas
# departments and territories elsewhere in the
# world (Réunion, Guadeloupe, the Caribbean Netherlands, Christmas Island…) are dropped, as on the lakes map.
MDD_FILE, MDD_MD5 = "MDD_v2.5_6904species.csv", "533e662fd5b8f66a5f56c191e7efac44"  # the release the labels name
MDD_PART = {"Andaman and Nicobar Islands": "IND", "Azores": "PRT", "Madeira": "PRT", "Canary Islands": "ESP",
            "Galápagos Islands": "ECU", "Prince Edward Islands": "ZAF"}
MDD_NONE = {"ESH"}  # MDD files Western Saharan records under Morocco
def count_mammals(path):
    if hashlib.md5(pathlib.Path(path).read_bytes()).hexdigest() != MDD_MD5:
        sys.exit(f"--mdd: {path} is not {MDD_FILE} (md5 {MDD_MD5}); update MDD_FILE/MDD_MD5 and the labels for a new release")
    species, unmatched = collections.defaultdict(set), set()
    with open(path, encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r["extinct"] == "1" or r["domestic"] == "1":
                continue
            for t in r["countryDistribution"].split("|"):
                t = t.strip()
                if not t or t.endswith("?") or t in ("NA", "Domesticated"):
                    continue
                i = MDD_PART.get(t) or iso_of(t)
                if i:
                    species[i].add(r["sciName"])
                else:
                    unmatched.add(t)
    print("  MDD names with no map code (dropped):", "; ".join(sorted(unmatched)) or "-", file=sys.stderr)
    empty = [i for i in geo_ids if not species.get(i) and i not in NO_DATA | MDD_NONE]
    if empty:
        print("  WARNING: map countries with no MDD species — check the name mapping:", " ".join(empty), file=sys.stderr)
    return {i: len(species[i]) for i in geo_ids if species.get(i)}

ap = argparse.ArgumentParser()
ap.add_argument("--hydrolakes", help="path to HydroLAKES_points_v10_shp.zip (omit to keep the committed lake counts)")
ap.add_argument("--mdd", help="path to MDD_v2.5_6904species.csv (omit to keep the committed mammal counts)")
args = ap.parse_args()
prev = json.loads(OUT.read_text()) if OUT.exists() else {"maps": {}, "meta": {}}
lakes = count_lakes(args.hydrolakes) if args.hydrolakes else prev["maps"].get("lakes", {})
mammals = count_mammals(args.mdd) if args.mdd else prev["maps"].get("mammals", {})

today = datetime.date.today().isoformat()
maps = {"medianAge": keep(med), "peak": keep(peak), "coastline": keep(coast), "lakes": keep(lakes), "dino": keep(dino),
        "mammals": keep(mammals)}
meta = {
    "builtAt": today,
    "medianAge": "UN World Population Prospects 2024, 2024 medium variant (via Our World in Data)",
    "peak": "CIA World Factbook (factbook/factbook.json, CC0), Elevation > highest point; Israel = Har Meron (1,208 m), since the map draws the Golan Heights as Syria",
    "coastline": "CIA World Factbook (factbook/factbook.json, CC0), Coastline",
    "lakes": "HydroLAKES v1.0 (Messager et al. 2016, CC-BY 4.0), natural lakes >= 10 ha by pour-point country"
             + ("" if args.hydrolakes else " — counts carried over from " + prev["meta"].get("lakesBuiltAt", "an earlier build")),
    "lakesBuiltAt": today if args.hydrolakes else prev["meta"].get("lakesBuiltAt"),
    "dino": "Paleobiology Database, collections with non-avian dinosaurs (Dinosauria^Aves), accessed " + today,
    "mammals": "Mammal Diversity Database v2.5 (doi:10.5281/zenodo.21654811, CC-BY 4.0), living wild native species "
               "per country, land and sea; uncertain records skipped"
               + ("" if args.mdd else " — counts carried over from " + prev["meta"].get("mammalsBuiltAt", "an earlier build")),
    "mammalsBuiltAt": today if args.mdd else prev["meta"].get("mammalsBuiltAt"),
}
OUT.write_text(json.dumps({"meta": meta, "maps": maps}, indent=0, separators=(",", ":"), sort_keys=False) + "\n")
for k, m in maps.items():
    missing = [i for i in geo_ids if i not in m and i not in NO_DATA]
    print(f"{k:10s} {len(m):3d} countries  missing: {' '.join(missing) or '-'}")
print("Wrote", OUT.relative_to(ROOT))
