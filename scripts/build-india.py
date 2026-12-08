#!/usr/bin/env python3
"""Build the India (states and union territories) view: data/india/*.json.

Every number is computed from an official publication downloaded by this
script; nothing is typed in by hand.

  states.geo.json  36 states/UTs (2020 onwards: Telangana, DNH & DD merged,
                   J&K and Ladakh) — DataMeet India "States/Admin2" (CC BY 4.0),
                   which follows the Survey of India outline. Gilgit-Baltistan
                   is part of Ladakh, as on the Survey of India map of 2019.
  population, sexRatio, literacy, urban
                   Census of India 2011, Primary Census Abstract, India/State/
                   District (Office of the Registrar General). Census 2011 had
                   undivided Andhra Pradesh and Jammu & Kashmir; Telangana and
                   Ladakh are summed from their 2011 districts.
  incomePC         Per capita Net State Domestic Product at current prices,
                   2011-12 series — Economic Survey 2025-26, Statistical
                   Appendix Table 1.11A (state DESs, as on 1 Aug 2025).
  imr, birthRate   Infant mortality rate and crude birth rate — Sample
                   Registration System bulletins, reference years 2014-2024
                   (ORGI), Table 1.
  forest           Forest cover as % of geographical area — India State of
                   Forest Report 2023, Vol. 1, Table 2.4 (Forest Survey of India).
  tfr, stunting, instBirths, vaccination, womenOverweight, womenInternet
                   National Family Health Survey: NFHS-6 (2023-24) India and
                   State/UT Fact Sheets (IIPS, May 2026), which also reprint the
                   NFHS-5 (2019-21) totals — two rounds per state.

Requires (build-time only): pip install shapely pyshp openpyxl pdfplumber
Run:   python3 scripts/build-india.py [--cache DIR]
Downloads ~60 MB into --cache (default: a folder in the system temp dir) and
checks each file's md5, so a re-published source fails loudly instead of being
parsed with stale assumptions. The output is committed; the site needs no Python.
"""
import argparse, datetime, hashlib, json, pathlib, re, sys, tempfile, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/india"
UA = {"User-Agent": "maps-mania-data-build/1.0"}

DATAMEET = "https://raw.githubusercontent.com/datameet/maps/2c0c306a0c786a83876065a62b7b82646d8a639d/States/"
CENSUS = "https://censusindia.mha.gov.in/nada/index.php/catalog/42557/download/46183/2011-IndiaStateDist-0000.xlsx"
ES_NSDP = "https://www.indiabudget.gov.in/economicsurvey/doc/stat/tab1.11a.xlsx"
ISFR = "https://fsi.nic.in/uploads/isfr2023/isfr_book_eng-vol-1_2023.pdf"
NFHS = "https://www.nfhsiips.in/nfhsuser/assets/National%20Family%20Health%20Survey%20(NFHS-6)%202023-2024%20Fact%20Sheets.pdf"
SRS = {  # reference year -> (catalog id, file id) on censusindia.gov.in/nada
    2014: (42707, 46377), 2015: (42683, 46353), 2016: (42684, 46354), 2017: (42685, 46355),
    2018: (42682, 46352), 2019: (42686, 46356), 2020: (42687, 46357), 2021: (45562, 49759),
    2022: (45567, 49764), 2023: (46178, 50426), 2024: (47150, 51394)}
SOURCES = {  # local name -> (url, md5)
    "Admin2.shp": (DATAMEET + "Admin2.shp", "2cd5b89e0d7f92af349032e8d6df3be3"),
    "Admin2.dbf": (DATAMEET + "Admin2.dbf", "45658e48277c9fdef06a0af193f2ac5a"),
    "Admin2.shx": (DATAMEET + "Admin2.shx", "db113ca4a395167e49de9b1df61728a2"),
    "census2011-IndiaStateDist.xlsx": (CENSUS, "efa3e80a3e228b701ab2d7e7130028cf"),
    "es2025-26-tab1.11a.xlsx": (ES_NSDP, "676ccaf1099ec216929c5f0b77bf386d"),
    "isfr2023-vol1.pdf": (ISFR, "74b9777b3eab3672116ddd2ffd4c4c59"),
    "nfhs6-factsheets.pdf": (NFHS, "3944fa77573f153232dfc944d6a67ae4"),
}
SRS_MD5 = {2014: "ae56dcfe346d09755616e91b60e311d0", 2015: "9f3719b3bf6d8caf90b145f14a03b8e9",
           2016: "71ee0f43f5c324ac2d971d02d56b0682", 2017: "34d67fb6cb290d266e2d920e0353d924",
           2018: "be43ef0882c026987e4829e26a38c909", 2019: "5c1c919c072bd1b48681aa5ff855b2bb",
           2020: "a8a1d3802388ba54b342efcc69b50cc9", 2021: "38ec3945ef3f7f8fde24c4fe003d6ada",
           2022: "0630e54e694d9225276a244c70a59241", 2023: "671dc03d81b5e89c7484c4dd73af90e0",
           2024: "8b4b0f160f0286d060d04536338e28ff"}
for y, (cat, fid) in SRS.items():
    SOURCES[f"srs-bulletin-{y}.pdf"] = (f"https://censusindia.mha.gov.in/nada/index.php/catalog/{cat}/download/{fid}", SRS_MD5[y])

# ---------------------------------------------------------------- the 36 states / UTs (ISO 3166-2:IN, 2023 codes)
STATES = [  # code, display name, type, DataMeet ST_NM
    ("IN-AN", "Andaman & Nicobar Islands", "UT", "Andaman & Nicobar"),
    ("IN-AP", "Andhra Pradesh", "State", "Andhra Pradesh"),
    ("IN-AR", "Arunachal Pradesh", "State", "Arunachal Pradesh"),
    ("IN-AS", "Assam", "State", "Assam"),
    ("IN-BR", "Bihar", "State", "Bihar"),
    ("IN-CH", "Chandigarh", "UT", "Chandigarh"),
    ("IN-CG", "Chhattisgarh", "State", "Chhattisgarh"),
    ("IN-DH", "Dadra & Nagar Haveli and Daman & Diu", "UT", "Dadra and Nagar Haveli and Daman and Diu"),
    ("IN-DL", "Delhi", "UT", "Delhi"),
    ("IN-GA", "Goa", "State", "Goa"),
    ("IN-GJ", "Gujarat", "State", "Gujarat"),
    ("IN-HR", "Haryana", "State", "Haryana"),
    ("IN-HP", "Himachal Pradesh", "State", "Himachal Pradesh"),
    ("IN-JK", "Jammu & Kashmir", "UT", "Jammu & Kashmir"),
    ("IN-JH", "Jharkhand", "State", "Jharkhand"),
    ("IN-KA", "Karnataka", "State", "Karnataka"),
    ("IN-KL", "Kerala", "State", "Kerala"),
    ("IN-LA", "Ladakh", "UT", "Ladakh"),
    ("IN-LD", "Lakshadweep", "UT", "Lakshadweep"),
    ("IN-MP", "Madhya Pradesh", "State", "Madhya Pradesh"),
    ("IN-MH", "Maharashtra", "State", "Maharashtra"),
    ("IN-MN", "Manipur", "State", "Manipur"),
    ("IN-ML", "Meghalaya", "State", "Meghalaya"),
    ("IN-MZ", "Mizoram", "State", "Mizoram"),
    ("IN-NL", "Nagaland", "State", "Nagaland"),
    ("IN-OD", "Odisha", "State", "Odisha"),
    ("IN-PY", "Puducherry", "UT", "Puducherry"),
    ("IN-PB", "Punjab", "State", "Punjab"),
    ("IN-RJ", "Rajasthan", "State", "Rajasthan"),
    ("IN-SK", "Sikkim", "State", "Sikkim"),
    ("IN-TN", "Tamil Nadu", "State", "Tamil Nadu"),
    ("IN-TS", "Telangana", "State", "Telangana"),
    ("IN-TR", "Tripura", "State", "Tripura"),
    ("IN-UP", "Uttar Pradesh", "State", "Uttar Pradesh"),
    ("IN-UK", "Uttarakhand", "State", "Uttarakhand"),
    ("IN-WB", "West Bengal", "State", "West Bengal"),
]
CODES = {c for c, *_ in STATES}
NAMES = {c: n for c, n, *_ in STATES}

def key(s):
    """Normalise a state name as printed in a source table."""
    s = re.sub(r"[*#@]+|\(.*?\)|-UT$|\bUT\b", "", s).lower().replace("&", "and")
    return re.sub(r"[^a-z]", "", s)
ALIAS = {key(n): c for c, n, *_ in STATES}
ALIAS.update({key(d): c for c, _, _, d in STATES})
ALIAS.update({k: v for k, v in {
    "nctofdelhi": "IN-DL", "orissa": "IN-OD", "uttaranchal": "IN-UK", "pondicherry": "IN-PY",
    "andamanandnicobarislands": "IN-AN", "anislands": "IN-AN", "jammuandkashmir": "IN-JK",
    "dadraandnagarhavelianddamananddiu": "IN-DH", "jammuandkashmirut": "IN-JK", "ladakhut": "IN-LA",
    "jammuandkashmirandladakh": "IN-JK",  # SRS 2018-19: one figure for both, kept on J&K (see the note)
}.items()})
SPLIT_ONLY = {"dadraandnagarhaveli", "damananddiu"}  # pre-2020 halves of IN-DH: separate rates can't be merged
def code_of(name):
    k = key(name)
    if k in SPLIT_ONLY:
        return None
    if k not in ALIAS:
        sys.exit(f"unknown state name in source: {name!r}")
    return ALIAS[k]

# ---------------------------------------------------------------- downloads
def fetch(cache):
    cache.mkdir(parents=True, exist_ok=True)
    for name, (url, md5) in SOURCES.items():
        p = cache / name
        if not p.exists():
            print(f"downloading {name} …", file=sys.stderr)
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=600) as r:
                p.write_bytes(r.read())
        got = hashlib.md5(p.read_bytes()).hexdigest()
        if got != md5:
            sys.exit(f"{name}: md5 {got} ≠ {md5}. The source was re-published — check the parser against it, then update SOURCES.")
    return cache

def put(out, code, year, value, src):
    """Set out[code][year], refusing to let a second source row silently replace a different value."""
    old = out.setdefault(code, {}).get(year)
    assert old is None or old == value, f"{src}: two rows give {code} {year}: {old} and {value}"
    out[code][year] = value


def write(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")

def record(id_, source, values, note=""):
    years = sorted({y for v in values.values() for y in v})
    return {"id": id_, "source": source, "note": note, "builtAt": datetime.date.today().isoformat(),
            "years": years, "states": {c: values[c] for c in sorted(values)}}

# ---------------------------------------------------------------- boundaries
def build_geo(cache):
    import shapefile
    from shapely.geometry import shape, mapping, Polygon, MultiPolygon
    r = shapefile.Reader(str(cache / "Admin2"))
    by_name = {rec[0]: shape(s.__geo_interface__).buffer(0) for s, rec in zip(r.shapes(), r.records())}
    assert len(by_name) == 36, f"expected 36 states/UTs, got {len(by_name)}"

    def signed(ring):
        return sum(ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1] for i in range(len(ring) - 1)) / 2

    def rnd(c):
        return [round(c[0], 3), round(c[1], 3)] if isinstance(c[0], (int, float)) else [rnd(x) for x in c]

    feats = []
    for code, name, typ, dm in STATES:
        g = by_name.pop(dm)
        # ~1 km tolerance: under 2 px even at the deepest zoom the map allows, and
        # small enough that neighbouring states don't show slivers.
        g = g.simplify(0.01, preserve_topology=True)
        parts = list(g.geoms) if g.geom_type == "MultiPolygon" else [g]
        big = [p for p in parts if p.area > 2e-5]
        parts = big or sorted(parts, key=lambda p: -p.area)[:40]  # islands-only UTs keep their islands
        geo = mapping(MultiPolygon(parts) if len(parts) > 1 else parts[0])
        geo = {"type": geo["type"], "coordinates": rnd(geo["coordinates"])}
        # D3 spherical winding: exterior rings clockwise (negative signed area
        # in lon/lat), holes the other way — see scripts/build-india-world.py.
        for poly in ([geo["coordinates"]] if geo["type"] == "Polygon" else geo["coordinates"]):
            for i, ring in enumerate(poly):
                s = signed(ring)
                if (i == 0 and s > 0) or (i > 0 and s < 0):
                    poly[i] = ring[::-1]
        feats.append({"type": "Feature", "id": code, "properties": {"name": name, "type": typ}, "geometry": geo})
    assert not by_name, f"unmapped DataMeet features: {list(by_name)}"
    write("states.geo.json", {"type": "FeatureCollection",
                              "source": "DataMeet India, States/Admin2 (CC BY 4.0) — Survey of India outline",
                              "features": feats})
    print(f"states.geo.json: {len(feats)} features, {(OUT / 'states.geo.json').stat().st_size / 1024:.0f} KiB", file=sys.stderr)

# ---------------------------------------------------------------- Census 2011
TELANGANA_2011 = {"adilabad", "nizamabad", "karimnagar", "medak", "hyderabad", "rangareddy",
                  "mahbubnagar", "nalgonda", "warangal", "khammam"}
LADAKH_2011 = {"leh", "kargil"}
def build_census(cache):
    import openpyxl
    ws = openpyxl.load_workbook(cache / "census2011-IndiaStateDist.xlsx", read_only=True).worksheets[0]
    rows = ws.iter_rows(values_only=True)
    head = next(rows)
    col = {h: i for i, h in enumerate(head)}
    agg, india = {}, {}
    cur_state = None
    for r in rows:
        level, name, tru = r[col["Level"]], r[col["Name"]], r[col["TRU"]]
        vals = {k: r[col[k]] for k in ("TOT_P", "TOT_M", "TOT_F", "P_06", "P_LIT")}
        if level == "India":
            india[tru] = vals
            continue
        if level == "STATE":
            cur_state = name
            continue
        if level != "DISTRICT":
            continue
        d = re.sub(r"\(.*?\)|\s", "", name).lower()
        if key(cur_state) == "andhrapradesh":
            code = "IN-TS" if d in TELANGANA_2011 else "IN-AP"
        elif key(cur_state) == "jammuandkashmir":
            code = "IN-LA" if d in LADAKH_2011 else "IN-JK"
        elif key(cur_state) in SPLIT_ONLY:
            code = "IN-DH"  # Census counts add up, unlike rates
        else:
            code = code_of(cur_state)
        a = agg.setdefault(code, {}).setdefault(tru, dict.fromkeys(vals, 0))
        for k, v in vals.items():
            a[k] += v
    assert set(agg) == CODES, f"census: missing {CODES - set(agg)}"
    tot = sum(a["Total"]["TOT_P"] for a in agg.values())
    assert tot == india["Total"]["TOT_P"] == 1210854977, f"census: districts sum to {tot}"
    pop = {c: {"2011": a["Total"]["TOT_P"]} for c, a in agg.items()}
    sex = {c: {"2011": round(1000 * a["Total"]["TOT_F"] / a["Total"]["TOT_M"])} for c, a in agg.items()}
    lit = {c: {"2011": round(100 * a["Total"]["P_LIT"] / (a["Total"]["TOT_P"] - a["Total"]["P_06"]), 2)} for c, a in agg.items()}
    urb = {c: {"2011": round(100 * a["Urban"]["TOT_P"] / a["Total"]["TOT_P"], 2)} for c, a in agg.items()}
    # Spot checks against published Census 2011 final figures.
    assert pop["IN-TS"]["2011"] == 35193978 and pop["IN-LA"]["2011"] == 274289
    assert sex["IN-KL"]["2011"] == 1084 and sex["IN-HR"]["2011"] == 879
    assert lit["IN-KL"]["2011"] == 94.0 and lit["IN-BR"]["2011"] == 61.8, (lit["IN-KL"], lit["IN-BR"])
    src = "Census of India 2011, Primary Census Abstract (ORGI)"
    split = ("Census 2011 predates Telangana (2014) and Ladakh (2019): both are summed from their 2011 districts "
             "(Telangana's 10 districts, including the Khammam mandals that moved to Andhra Pradesh in 2014; Ladakh = Leh + Kargil).")
    write("population.json", record("population", src, pop, split))
    write("sexRatio.json", record("sexRatio", src, sex, "Females per 1,000 males. " + split))
    write("literacy.json", record("literacy", src, lit, "Literates as % of people aged 7 and over. " + split))
    write("urban.json", record("urban", src, urb, "Share of people living in statutory and census towns. " + split))
    i = india["Total"]
    print(f"census: India {i['TOT_P']:,}, sex ratio {1000 * i['TOT_F'] / i['TOT_M']:.0f}, "
          f"literacy {100 * i['P_LIT'] / (i['TOT_P'] - i['P_06']):.2f}%", file=sys.stderr)

# ---------------------------------------------------------------- Economic Survey: per capita NSDP
def build_income(cache):
    import openpyxl
    ws = openpyxl.load_workbook(cache / "es2025-26-tab1.11a.xlsx", data_only=True).worksheets[0]
    rows = list(ws.iter_rows(values_only=True))
    hdr = next(r for r in rows if r[1] and str(r[1]).startswith("State"))
    years = {i: int(str(h)[:4]) for i, h in enumerate(hdr) if h and re.match(r"^\d{4}-\d{2}$", str(h))}
    out = {}
    for r in rows:
        if not isinstance(r[0], (int, float)) or not r[1]:
            continue
        code = code_of(str(r[1]))
        for i, y in years.items():
            if isinstance(r[i], (int, float)):
                put(out, code, str(y), round(r[i]), "income")
    assert len(out) == 34 and out["IN-TS"]["2024"] > 300000, len(out)
    write("incomePC.json", record("incomePC", "Economic Survey 2025-26, Statistical Appendix Table 1.11A (state DESs, as on 01.08.2025)", out,
          "Per capita Net State Domestic Product at current prices, 2011-12 series; year = start of the fiscal year (2024 = 2024-25). "
          "Jammu & Kashmir includes Ladakh up to 2018-19. No figures for Lakshadweep or Dadra & Nagar Haveli and Daman & Diu."))
    print(f"income: {len(out)} states/UTs, {min(years.values())}-{max(years.values())}", file=sys.stderr)

# ---------------------------------------------------------------- SRS bulletins: infant mortality
NUM = re.compile(r"^(?:\d+(?:\.\d+)?|[-–—]|\*?NA\*?)$")  # NA = no infant death in the sample
def srs_rows(text):
    """Rows of Table 1 as (name, [12 values]). Handles the bulletins' quirks:
    a group's first row printed with its numbers on the line above the name,
    and 'Dadra & Nagar Haveli' / numbers / 'and Daman & Diu' split over 3 lines."""
    start = re.search(r"\n1 2 3 4 5 6 7 8 9 10 11 12 13\n", text).end()
    end = text.find("Note", start)
    rows, pend_nums, pend_name = [], None, None
    for line in text[start:end if end > 0 else None].splitlines():
        toks = line.split()
        n = 0
        while n < len(toks) and NUM.match(toks[-1 - n]):
            n += 1
        nums, name = toks[len(toks) - n:], " ".join(toks[:len(toks) - n])
        name = re.sub(r"^\d+\.\s*", "", name).strip()
        numbered = bool(re.match(r"^\s*\d+\.", line))
        if n >= 12 and name.startswith("and ") and pend_name:
            rows.append([pend_name + " " + name, nums[-12:]]); pend_name = None
        elif n >= 12 and name:
            rows.append([name, nums[-12:]])
        elif n == 12:
            if pend_name:
                rows.append([pend_name, nums]); pend_name = None
            else:
                pend_nums = nums
        elif name.startswith("and ") and rows:
            rows[-1][0] += " " + name
        elif numbered or name == "India":
            if pend_nums:
                rows.append([name, pend_nums]); pend_nums = None
            else:
                pend_name = name
    return rows

def build_srs(cache):
    """Birth rate (printed column 2, total) and infant mortality (column 11, total) from SRS Table 1."""
    import pdfplumber
    out, births = {}, {}
    for y in SRS:
        with pdfplumber.open(cache / f"srs-bulletin-{y}.pdf") as pdf:
            text = next(t for t in (p.extract_text() or "" for p in pdf.pages)
                        if re.search(rf"Table\s*1[:.]?\s*Estimated.*{y}", t))
        rows = srs_rows(text)
        names = [n for n, _ in rows]
        assert names[0] == "India" and len(rows) >= 34, (y, names)
        for name, nums in rows[1:]:
            code = code_of(name)
            if code and NUM.match(nums[9]) and re.match(r"\d", nums[9]):
                put(out, code, str(y), float(nums[9]) if "." in nums[9] else int(nums[9]), f"SRS {y}")
            if code and re.match(r"^\d+(\.\d+)?$", nums[0]):
                put(births, code, str(y), float(nums[0]), f"SRS {y} birth rate")
        print(f"srs {y}: India IMR {rows[0][1][9]}, birth rate {rows[0][1][0]}; {sum(str(y) in v for v in out.values())} states/UTs", file=sys.stderr)
        assert 15 < float(rows[0][1][0]) < 25, f"SRS {y}: India birth rate {rows[0][1][0]} — column order changed?"
    assert out["IN-KL"]["2024"] == 8 and out["IN-CG"]["2024"] == 36 and out["IN-TS"]["2014"] == 35
    write("imr.json", record("imr", "Sample Registration System bulletins 2014-2024, Table 1 (ORGI)", out,
          "Infant deaths per 1,000 live births. For smaller states and UTs the SRS publishes a three-year average "
          "ending in the year shown. Jammu & Kashmir includes Ladakh up to 2019; Ladakh is reported separately from 2020. "
          "Dadra & Nagar Haveli and Daman & Diu appear from their 2020 merger (their separate earlier rates can't be combined)."))
    assert "IN-LA" not in {c for c, v in out.items() if "2019" in v} and "2020" in out["IN-LA"], "Ladakh split year changed"
    assert births["IN-KL"]["2024"] == 11.1 and births["IN-BR"]["2024"] == 26.8 and births["IN-DL"]["2024"] == 12.8
    assert set(births) == set(out), sorted(set(births) ^ set(out))
    write("birthRate.json", record("birthRate", "Sample Registration System bulletins 2014-2024, Table 1 (ORGI)", births,
          "Live births per 1,000 people in the year shown (single-year estimates for every state and UT; the SRS averages "
          "only infant mortality over three years). Jammu & Kashmir includes Ladakh up to 2019; Ladakh is reported separately from 2020. "
          "Dadra & Nagar Haveli and Daman & Diu appear from their 2020 merger."))

# ---------------------------------------------------------------- ISFR 2023: forest cover
def build_forest(cache):
    import pdfplumber
    with pdfplumber.open(cache / "isfr2023-vol1.pdf") as pdf:
        page = next(p for p in pdf.pages[75:95] if "Table 2.4 State/UT wise Forest Cover" in (p.extract_text() or "")
                    and "Telangana" in (p.extract_text() or ""))
        text = page.extract_text()
    out, pending = {}, None
    for line in text.splitlines():
        toks = line.split()
        n = 0
        while n < len(toks) and re.match(r"^-?[\d,]+\.\d+$", toks[-1 - n]):
            n += 1
        name = " ".join(toks[:len(toks) - n])
        if n == 29 and name:  # A … T(=forest cover 2023) … %: one row per state/UT
            v = [float(t.replace(",", "")) for t in toks[len(toks) - n:]]
            area, cover = v[0], v[20]
            nm = {"Arunachal": "Arunachal Pradesh", "Himachal": "Himachal Pradesh", "Madhya": "Madhya Pradesh",
                  "A & N Islands": "Andaman & Nicobar Islands", "Dadra & Nagar": "IN-DH", "Total": None}.get(name, name)
            if nm is None:
                assert abs(100 * cover / area - 21.76) < .01, "India forest cover should be 21.76%"
                continue
            code = nm if nm in CODES else code_of(nm)
            put(out, code, "2023", round(100 * cover / area, 2), "ISFR")
    assert len(out) == 34 and out["IN-MZ"]["2023"] > 80, (len(out), sorted(CODES - set(out)))
    write("forest.json", record("forest", "India State of Forest Report 2023, Vol. 1, Table 2.4 (Forest Survey of India)", out,
          "Forest cover (canopy density ≥ 10%, ≥ 1 ha) as % of geographical area. FSI has not received separate "
          "geographical areas for Jammu & Kashmir and Ladakh from the Survey of India, so neither has a percentage."))
    print(f"forest: {len(out)} states/UTs", file=sys.stderr)

# ---------------------------------------------------------------- NFHS-6 (2023-24) with NFHS-5 (2019-21)
# The NFHS-6 fact sheets print, for each indicator, NFHS-6 Urban, Rural, Total and the
# NFHS-5 Total. We keep the two totals: year "2019" = NFHS-5 (2019-21), "2023" = NFHS-6 (2023-24).
NFHS_IND = {  # record -> (indicator number, words its label must contain, India NFHS-6, NFHS-5, note)
    "tfr": (18, "totalfertilityrate", 2.0, 2.0, "Children a woman would have over her life at the birth rates of the 3 years before the survey."),
    "stunting": (69, "stunted", 29.3, 35.5, "Children under 5 whose height is below -2 SD of the WHO standard for their age."),
    "instBirths": (35, "institutionalbirths", 90.6, 88.6, "Births in the 5 years before the survey that took place in a health facility."),
    "vaccination": (44, "fullyvaccinated", 82.6, 76.6, "Children aged 12-23 months with BCG, measles, and 3 doses each of polio and DPT/pentavalent, from the card or the mother's recall."),
    "womenOverweight": (76, "overweightorobese", 30.7, 24.0, "Women aged 15-49 with a body mass index of 25 or more (pregnant and recently delivered women excluded)."),
    "womenInternet": (14, "womenwhohaveeverusedtheinternet", 64.3, 33.3, "Women aged 15-49 who have ever used the internet."),
    # A leading ^ means the label must START with these words (e.g. "men…" vs "women…").
    "healthInsurance": (7, "healthinsurance", 60.2, 41.0, "Households where at least one usual member is covered by a health insurance or financing scheme."),
    "womenSchooling": (12, "^womenwithormoreyearsofschooling", 46.4, 41.0, "Women aged 15-49 with 10 or more years of schooling."),
    "menInternet": (15, "^menwhohaveeverusedtheinternet", 80.5, 51.2, "Men aged 15-49 who have ever used the internet."),
    "childMarriage": (16, "^womenageyearsmarriedbeforeage", 20.1, 23.3, "Women aged 20-24 who were married before age 18."),
    "contraception": (20, "^anymethod", 69.1, 66.7, "Currently married women aged 15-49 using any family planning method, modern or traditional."),
    "unmetNeed": (25, "^totalunmetneed", 8.5, 9.4, "Currently married women aged 15-49 who want to space or stop births but use no contraception."),
    "caesarean": (38, "^birthsdeliveredbycaesareansection", 27.2, 21.5, "Births in the 5 years before the survey delivered by caesarean section."),
    "exclBreastfeed": (62, "^childrenunderagemonthsexclusivelybreastfed", 55.8, 63.7, "Children under 6 months who are exclusively breastfed (youngest child living with the mother)."),
    "wasting": (70, "whoarewasted", 19.0, 19.3, "Children under 5 whose weight is below -2 SD of the WHO standard for their height."),
    "underweight": (72, "whoareunderweight", 31.8, 32.1, "Children under 5 whose weight is below -2 SD of the WHO standard for their age."),
    "sugarWomen": (80, "^bloodsugarlevelhighorveryhigh", 17.8, 13.5, "Women aged 15+ with random blood sugar above 140 mg/dl, or taking medicine to control it."),
    "sugarMen": (83, "^bloodsugarlevelhighorveryhigh", 20.9, 15.6, "Men aged 15+ with random blood sugar above 140 mg/dl, or taking medicine to control it."),
    "bpWomen": (86, "^elevatedbloodpressure", 19.4, 21.3, "Women aged 15+ with blood pressure of 140/90 or more, or taking medicine to control it."),
    "bpMen": (89, "^elevatedbloodpressure", 22.1, 24.0, "Men aged 15+ with blood pressure of 140/90 or more, or taking medicine to control it."),
    "womenBank": (92, "^womenhavingabankorsavingsaccount", 89.0, 78.6, "Women aged 15-49 with a bank or savings account that they use themselves."),
    "womenPhone": (93, "^womenhavingamobilephone", 63.6, 53.9, "Women aged 15-49 with a mobile phone that they use themselves."),
    "spousalViolence": (95, "everexperiencedspousalviolence", 22.3, 29.2, "Ever-married women aged 18-49 who have ever experienced physical or sexual violence by their husband."),
    "menTobacco": (99, "^menageyearsandabovewhouseanykindoftobacco", 36.3, 38.0, "Men aged 15+ who use any kind of tobacco."),
    "menAlcohol": (101, "^menageyearsandabovewhoconsumealcohol", 18.9, 18.7, "Men aged 15+ who drink alcohol."),
}
# Indicators 80/83 and 86/89 share their labels (only the Women/Men subheading differs),
# so for those the number and India's published totals are what pin them down.
NFHS_VAL = re.compile(r"^(?:\(?\d+(?:\.\d+)?\)?|\*|na|NA|nc|-)$")

# Sheets whose printed label for an indicator is a known misprint. Chhattisgarh and Goa print
# indicator 86 with the "Mildly elevated…" wording of 84, but its values are the combined
# "elevated or taking medicine" figure; the hypertension check below holds them to that.
NFHS_MISLABELLED = {("Chhattisgarh", 86): "mildlyelevatedbloodpressure", ("Goa", 86): "mildlyelevatedbloodpressure"}
# Totals NFHS suppresses (*: fewer than 25 cases) in both rounds, so the state has no record at all.
NFHS_SUPPRESSED = {("exclBreastfeed", "IN-CH")}

def nfhs_rows(lines):
    """Indicator number -> (label text, [NFHS-6 urban, rural, total, NFHS-5 total]) for one sheet.
    A row's four numbers end its first line, or — when the label wraps — end a continuation
    line or make up a line of their own. Anything else (numbers split over two lines, as in
    Assam and Bihar indicator 45; or no numbers before the next indicator starts) gives
    vals = None: the column order can't be read safely, and build_nfhs refuses to use it."""
    start = re.compile(r"^\s*(\d{1,3})\.\s*(?=[A-Za-z])")
    def tail(line):  # (text part, trailing value tokens)
        toks = line.split(); k = 0
        while k < len(toks) and NFHS_VAL.match(toks[-1 - k]):
            k += 1
        return " ".join(toks[:len(toks) - k]), toks[len(toks) - k:]
    rows = {}
    for i, line in enumerate(lines):
        m = start.match(line)
        if not m:
            continue
        text, vals = tail(line)
        if not vals:  # the label wraps
            vals = None
            for j in range(i + 1, len(lines)):
                if start.match(lines[j]):
                    break  # reached the next indicator without finding this one's numbers
                more, vs = tail(lines[j])
                text += " " + more
                if vs:
                    vals = vs
                    if not more:  # numbers on a line of their own: the label may go on below
                        text += " " + (lines[j + 1] if j + 1 < len(lines) and not start.match(lines[j + 1]) else "")
                    break
        if vals is not None and len(vals) != 4:
            vals = None
        assert int(m.group(1)) not in rows, m.group(1)
        rows[int(m.group(1))] = (text, vals)
    return rows

def build_nfhs(cache):
    import pdfplumber
    sheets = {}  # state name as printed -> lines of its 3 pages
    with pdfplumber.open(cache / "nfhs6-factsheets.pdf") as pdf:
        for pg in pdf.pages:
            t = pg.extract_text() or ""
            m = re.match(r"\s*(.+?)\s*-\s*K\s*e\s*y\s+Indicators", t)  # headings are sometimes letter-spaced
            if m:
                sheets.setdefault(m.group(1), []).extend(t.splitlines())
    squash = lambda s: re.sub(r"[^a-z]", "", s.lower())  # also drops the indicator number
    num = lambda v: float(v.strip("()")) if re.match(r"^\(?\d", v) else None  # (x) = 25-49 cases: kept; * = suppressed
    out = {rec: {} for rec in NFHS_IND}
    for name, lines in sheets.items():
        code = None if name == "India" else code_of(name)
        rows = nfhs_rows(lines)
        assert sorted(rows) == list(range(1, 102)), f"NFHS {name}: indicators {sorted(set(range(1, 102)) ^ set(rows))}"
        # Hypertension "elevated or on medicine" (86 women, 89 men) can't be below mild + severe (84+85, 87+88).
        used = {n for n, *_ in NFHS_IND.values()} | {84, 85, 87, 88}
        assert all(rows[k][1] is not None for k in used), f"NFHS {name}: unreadable rows {[k for k in used if rows[k][1] is None]}"
        for tot, a, b in ((86, 84, 85), (89, 87, 88)):
            for col in (2, 3):
                t, x, y = (num(rows[k][1][col]) for k in (tot, a, b))
                assert None in (t, x, y) or t + .05 >= x + y, f"NFHS {name}: indicator {tot} ({t}) < {a}+{b} ({x}+{y})"
        for rec, (n, words, *india, _) in NFHS_IND.items():
            text, vals = rows[n]
            body = squash(text)
            if (name, n) in NFHS_MISLABELLED:
                words = "^" + NFHS_MISLABELLED[name, n]  # the known misprint, exactly
            assert (body.startswith(words[1:]) if words[0] == "^" else words in body), \
                f"NFHS {name}: indicator {n} is not {rec}: {text!r}"
            v6, v5 = num(vals[2]), num(vals[3])
            if code is None:
                assert [v6, v5] == india, f"NFHS India {rec}: {v6}, {v5}"
                continue
            if v5 is not None: put(out[rec], code, "2019", v5, f"NFHS-5 {name}")
            if v6 is not None: put(out[rec], code, "2023", v6, f"NFHS-6 {name}")
    assert len(sheets) == 36 and "IN-MN" not in {c for v in out.values() for c in v}, sorted(sheets)
    for rec, (n, _, _, _, note) in NFHS_IND.items():
        # All 35 surveyed states/UTs, less the known fully suppressed ones; say which lack one round.
        expect = CODES - {"IN-MN"} - {c for r, c in NFHS_SUPPRESSED if r == rec}
        assert set(out[rec]) == expect, (rec, sorted(set(out[rec]) ^ expect))
        part = sorted(c for c, v in out[rec].items() if len(v) < 2)
        if part:
            print(f"nfhs {rec}: only one round for {part}", file=sys.stderr)
        write(f"{rec}.json", record(rec, "National Family Health Survey: NFHS-6 (2023-24) India and State/UT Fact Sheets, "
              f"indicator {n}, with the NFHS-5 (2019-21) figures they reprint (IIPS / MoHFW)", out[rec],
              note + " Two survey rounds: 2019-21 (NFHS-5) and 2023-24 (NFHS-6). NFHS-6 does not cover Manipur, and its fact "
              "sheets reprint no NFHS-5 figure for it. Figures based on 25-49 unweighted cases are kept but less certain; "
              "suppressed ones (fewer than 25 cases) are left blank. NFHS-6 results are as first published in May 2026."))
    assert out["stunting"]["IN-BR"] == {"2019": 42.9, "2023": 35.6} and out["tfr"]["IN-SK"]["2023"] == 1.0
    assert out["bpWomen"]["IN-CG"]["2023"] == 18.4 and out["bpWomen"]["IN-GA"]["2023"] == 26.2
    print(f"nfhs: {len(sheets) - 1} states/UTs, {len(NFHS_IND)} indicators", file=sys.stderr)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--cache", type=pathlib.Path, default=pathlib.Path(tempfile.gettempdir()) / "maps-mania-india-sources",
                    help="where downloaded sources are kept (default: %(default)s)")
    a = ap.parse_args()
    OUT.mkdir(exist_ok=True)
    cache = fetch(a.cache)
    build_geo(cache); build_census(cache); build_income(cache); build_srs(cache); build_forest(cache); build_nfhs(cache)
    print(f"wrote {OUT}", file=sys.stderr)
