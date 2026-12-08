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
  hindu, muslim, christian, sikh, buddhist
                   Census 2011 Table C-01, population by religious community.
  hindi            Census 2011 Table C-16, population by mother tongue.
  imr, birthRate, deathRate, naturalGrowth
                   Infant mortality, crude birth and death rates and natural
                   growth rate — Sample Registration System bulletins,
                   reference years 2014-2024 (ORGI), Table 1.
  unemployment, lfpr, womenLfpr
                   Periodic Labour Force Survey annual reports 2017-18 to
                   2023-24 (NSO, MoSPI): state tables, usual status, age 15+.
  mpceRural, mpceUrban
                   Household Consumption Expenditure Survey fact sheets
                   2022-23 and 2023-24 (NSO, MoSPI): average MPCE.
  mpi              NITI Aayog, National Multidimensional Poverty Index:
                   A Progress Review 2023 — headcount ratio, 2015-16 and 2019-21.
  renewables       MNRE Renewable Energy Statistics 2024-25, Table 8.1 —
                   installed RE capacity (MW), 2017-18 to 2024-25.
  forest           Forest cover as % of geographical area — India State of
                   Forest Report 2023, Vol. 1, Table 2.4 (Forest Survey of India).
  tfr, stunting, instBirths, vaccination, womenOverweight, womenInternet
                   National Family Health Survey: NFHS-6 (2023-24) India and
                   State/UT Fact Sheets (IIPS, May 2026), which also reprint the
                   NFHS-5 (2019-21) totals — two rounds per state.

Requires (build-time only): pip install shapely pyshp openpyxl xlrd pdfplumber
Run:   python3 scripts/build-india.py [--cache DIR]
Downloads ~300 MB into --cache (default: a folder in the system temp dir) and
checks each file's md5, so a re-published source fails loudly instead of being
parsed with stale assumptions. The output is committed; the site needs no Python.
"""
import argparse, datetime, hashlib, json, pathlib, re, sys, tempfile, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/india"
UA = {"User-Agent": "maps-mania-data-build/1.0"}

DATAMEET = "https://raw.githubusercontent.com/datameet/maps/2c0c306a0c786a83876065a62b7b82646d8a639d/States/"
CENSUS = "https://censusindia.mha.gov.in/nada/index.php/catalog/42557/download/46183/2011-IndiaStateDist-0000.xlsx"
NADA = "https://censusindia.mha.gov.in/nada/index.php/catalog/"
MOSPI = "https://mospi.gov.in/sites/default/files/publication_reports/"
PLFS = {  # survey year July-June, stored as its first year -> (file on MoSPI, md5)
    2017: ("Annual%20Report%2C%20PLFS%202017-18_31052019.pdf", "6119fa5f502ea80c985f0c094bb29929"),
    2018: ("Annual_Report_PLFS_2018_19_HL.pdf", "9866ca4e72d421baccb53f78d7a72670"),
    2019: ("Annual_Report_PLFS_2019_20F1.pdf", "20de3a0e6adb059f3dfaaf8bfff78c5e"),
    2020: ("Annual_Report_PLFS_2020%2021_0.pdf", "345be01ccfcaac97519b4ddb08f76828"),
    2021: ("AnnualReportPLFS2021-22F1.pdf", "74dba255a8f95e6c27fa8957dd547d38"),
    2022: ("AR_PLFS_2022_23N.pdf", "4635f105ce1ff65de6aadcc171cc0d5d"),
    2023: ("AnnualReport_PLFS2023-24L2.pdf", "20ed44b0f78bff8e21ec731f13168143")}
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
    # Census 2011 C-01 (religion) and C-16 (mother tongue): the India file has states only, so the
    # Andhra Pradesh and Jammu & Kashmir files supply the district rows that make Telangana and Ladakh.
    "census2011-C01-india.xls": (NADA + "11361/download/14474", "826c57aa0270c2cf9b0a8dd19b6cb746"),
    "census2011-C01-ap.xls": (NADA + "11363/download/14476", "b433df887a3bccd2c596b377dfc5044f"),
    "census2011-C01-jk.xls": (NADA + "11376/download/14489", "f55a2915741c3bb6b13953a50204bf9c"),
    "census2011-C16-india.xlsx": (NADA + "10191/download/13303", "9fdd5ea0efa4ccc564c469afcbfdd522"),
    "census2011-C16-ap.xlsx": (NADA + "10193/download/13305", "ae4258bb57ed9e2ab0598cecd1cd0f20"),
    "census2011-C16-jk.xlsx": (NADA + "10206/download/13318", "6b1560212f5afba6f331ca428bec7f0d"),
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
SOURCES.update({
    "hces-2022-23-factsheet.pdf": (MOSPI + "Factsheet_HCES_2022-23.pdf", "ffcdd4fe081ce9e8f159e197311beb8f"),
    "hces-2023-24-factsheet.pdf": (MOSPI + "HCES%20FactSheet%202023-24.pdf", "cd10834d58c9f3bb272e59ed34c89d14"),
    "niti-mpi-2023.pdf": ("https://www.niti.gov.in/sites/default/files/2023-08/India-National-Multidimentional-Poverty-Index-2023.pdf",
                          "d0021038ea86806462516b3a3461ffa8"),
    "mnre-re-statistics-2024-25.pdf": ("https://cdnbbsr.s3waas.gov.in/s3716e1b8c6cd17b771da77391355749f3/uploads/2025/11/20251106791170361.pdf",
                                       "bba792cbdf18f7b3fc7e8dd219be48a4"),
})
for y, (f, md5) in PLFS.items():
    SOURCES[f"plfs-{y}.pdf"] = (MOSPI + f, md5)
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
    "andamanandnisland": "IN-AN", "andamanandnislands": "IN-AN", "aandnislands": "IN-AN", "andamanandnicobar": "IN-AN",
    "puduchery": "IN-PY", "tamilnadu": "IN-TN", "dadarandnagarhavelidamananddiu": "IN-DH",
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
    return {c: v["2011"] for c, v in pop.items()}

def census_code(state, district=None):
    """Today's state/UT for a Census 2011 state (and, for the two states split since, district) name."""
    if district is not None:
        d = re.sub(r"^District\s*-\s*|\(.*?\)|\s", "", district).lower()
        if key(state) == "andhrapradesh":
            return "IN-TS" if d in TELANGANA_2011 else "IN-AP"
        if key(state) == "jammuandkashmir":
            return "IN-LA" if d in LADAKH_2011 else "IN-JK"
    return "IN-DH" if key(state) in SPLIT_ONLY else code_of(state)  # counts add up, unlike rates

CENSUS_SPLIT = ("Census 2011 predates Telangana (2014) and Ladakh (2019): both are summed from their 2011 districts "
                "(Telangana's 10 districts, including the Khammam mandals that moved to Andhra Pradesh in 2014; Ladakh = Leh + Kargil).")

# ---------------------------------------------------------------- Census 2011 C-01: religion
RELIGIONS = {"hindu": (10, "Hindu"), "muslim": (13, "Muslim"), "christian": (16, "Christian"),
             "sikh": (19, "Sikh"), "buddhist": (22, "Buddhist")}  # record -> (persons column, header)
def build_religion(cache, pop):
    import xlrd
    def sheet(name):
        ws = xlrd.open_workbook(cache / name).sheet_by_index(0)
        head = ws.row_values(2)
        assert head[7] == "Total" and all(head[c] == h for c, h in RELIGIONS.values()), f"{name}: columns moved: {head}"
        return [ws.row_values(i) for i in range(ws.nrows)]
    cols = [7] + [c for c, _ in RELIGIONS.values()]
    out, check = {}, {}
    def add(dst, code, r):
        a = dst.setdefault(code, [0] * len(cols))
        for j, c in enumerate(cols):
            a[j] += int(r[c])
    for r in sheet("census2011-C01-india.xls"):
        if r[6] != "Total" or not str(r[5]).startswith("State - "):
            continue
        state = r[5][8:].strip()
        if key(state) in ("andhrapradesh", "jammuandkashmir"):
            add(check, key(state), r)  # taken from the district files below
        else:
            add(out, census_code(state), r)
    for name, state in (("census2011-C01-ap.xls", "Andhra Pradesh"), ("census2011-C01-jk.xls", "Jammu & Kashmir")):
        got = {}
        for r in sheet(name):
            if r[6] == "Total" and str(r[5]).startswith("District - ") and r[3] == "00000" and r[4] == "000000":
                add(out, census_code(state, r[5]), r); add(got, 0, r)
        assert got[0] == check[key(state)], f"{name}: districts don't add up to the state row"
    assert set(out) == CODES, sorted(CODES ^ set(out))
    for c, a in out.items():
        assert a[0] == pop[c], f"C-01 {c}: {a[0]} people, the Primary Census Abstract has {pop[c]}"
    shares = {rec: {c: {"2011": round(100 * a[j + 1] / a[0], 2)} for c, a in out.items()} for j, rec in enumerate(RELIGIONS)}
    # Spot checks against Census 2011 published shares.
    assert shares["sikh"]["IN-PB"]["2011"] == 57.69 and shares["christian"]["IN-NL"]["2011"] == 87.93
    assert shares["muslim"]["IN-LD"]["2011"] == 96.58 and shares["buddhist"]["IN-SK"]["2011"] == 27.39
    assert shares["muslim"]["IN-KL"]["2011"] == 26.56 and shares["hindu"]["IN-HP"]["2011"] == 95.17
    tot = [sum(a[j] for a in out.values()) for j in range(len(cols))]
    assert tot[0] == 1210854977 and round(100 * tot[1] / tot[0], 2) == 79.8 and round(100 * tot[2] / tot[0], 2) == 14.23, tot
    src = "Census of India 2011, Table C-01: Population by religious community (ORGI)"
    for rec, (_, label) in RELIGIONS.items():
        write(f"{rec}.json", record(rec, src, shares[rec],
              f"People who gave their religion as {label}, as % of the population. " + CENSUS_SPLIT))
    print("religion: India " + ", ".join(f"{l} {100 * t / tot[0]:.2f}%" for (_, l), t in zip(RELIGIONS.values(), tot[1:])), file=sys.stderr)

# ---------------------------------------------------------------- Census 2011 C-16: mother tongue
def build_language(cache, pop):
    import openpyxl
    def rows(name):
        ws = openpyxl.load_workbook(cache / name, read_only=True).worksheets[0]
        it = ws.iter_rows(values_only=True)
        head = [next(it) for _ in range(4)][2:]
        assert head[0][4] == "Area name" and head[0][5] == "Mother" and head[1][7] == "P", f"{name}: columns moved"
        return [r for r in it if r[5] and str(r[5]).endswith("000")]  # language rows, not their mother tongues
    lang, hindi = {}, {}
    def add(code, r):
        lang[code] = lang.get(code, 0) + r[7]
        if r[5] == "006000":
            assert r[6].strip() == "6 HINDI", r
            hindi[code] = hindi.get(code, 0) + r[7]
    for r in rows("census2011-C16-india.xlsx"):
        if r[1] != "00" and r[2] == "000" and key(r[4]) not in ("andhrapradesh", "jammuandkashmir"):
            add(census_code(r[4]), r)
    for name, state in (("census2011-C16-ap.xlsx", "Andhra Pradesh"), ("census2011-C16-jk.xlsx", "Jammu & Kashmir")):
        for r in rows(name):
            if r[2] != "000" and r[3] == "00000":
                add(census_code(state, r[4]), r)
    assert set(lang) == CODES, sorted(CODES ^ set(lang))
    for c, n in lang.items():  # every person is under exactly one language
        assert n == pop[c], f"C-16 {c}: languages add up to {n}, the Primary Census Abstract has {pop[c]}"
    out = {c: {"2011": round(100 * hindi.get(c, 0) / lang[c], 2)} for c in lang}
    assert sum(hindi.values()) == 528347193, sum(hindi.values())
    assert out["IN-UP"]["2011"] == 94.08 and out["IN-TN"]["2011"] == 0.55, (out["IN-UP"], out["IN-TN"])
    write("hindi.json", record("hindi", "Census of India 2011, Table C-16: Population by mother tongue (ORGI)", out,
          "People whose mother tongue is grouped under Hindi, as % of the population. The Census counts 56 mother tongues "
          "under Hindi — Bhojpuri, Rajasthani, Chhattisgarhi, Haryanvi, Magahi and more — so this is wider than standard Hindi. "
          + CENSUS_SPLIT))
    print(f"language: India Hindi {100 * 528347193 / 1210854977:.2f}%", file=sys.stderr)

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
    """From SRS Table 1 (totals): birth rate (printed column 2), death rate (5), natural growth rate (8)
    and infant mortality (11)."""
    import pdfplumber
    out, births, deaths, growth = {}, {}, {}, {}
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
            for i, dst, what in ((0, births, "birth rate"), (3, deaths, "death rate"), (6, growth, "natural growth rate")):
                if code and re.match(r"^\d+(\.\d+)?$", nums[i]):
                    put(dst, code, str(y), float(nums[i]), f"SRS {y} {what}")
        print(f"srs {y}: India IMR {rows[0][1][9]}, birth rate {rows[0][1][0]}; {sum(str(y) in v for v in out.values())} states/UTs", file=sys.stderr)
        b, d, g = (float(rows[0][1][i]) for i in (0, 3, 6))
        assert 15 < b < 25 and 5 < d < 9 and abs(b - d - g) < 0.15, f"SRS {y}: India {b}/{d}/{g} — column order changed?"
    assert out["IN-KL"]["2024"] == 8 and out["IN-CG"]["2024"] == 36 and out["IN-TS"]["2014"] == 35
    write("imr.json", record("imr", "Sample Registration System bulletins 2014-2024, Table 1 (ORGI)", out,
          "Infant deaths per 1,000 live births. For smaller states and UTs the SRS publishes a three-year average "
          "ending in the year shown. Jammu & Kashmir includes Ladakh up to 2019; Ladakh is reported separately from 2020. "
          "Dadra & Nagar Haveli and Daman & Diu appear from their 2020 merger (their separate earlier rates can't be combined)."
          " Manipur's 2023 and 2024 estimates rest on a reduced sample (130 SRS units)."))
    assert "IN-LA" not in {c for c, v in out.items() if "2019" in v} and "2020" in out["IN-LA"], "Ladakh split year changed"
    assert births["IN-KL"]["2024"] == 11.1 and births["IN-BR"]["2024"] == 26.8 and births["IN-DL"]["2024"] == 12.8
    assert set(births) == set(out) == set(deaths) == set(growth), {k: sorted(CODES - set(v)) for k, v in (("imr", out), ("births", births), ("deaths", deaths), ("growth", growth))}
    assert deaths["IN-KL"]["2024"] == 7.3 and deaths["IN-DL"]["2024"] == 4.5 and growth["IN-BR"]["2024"] == 20.8
    for c, v in births.items():  # natural growth = births − deaths, to rounding
        for yy, bv in v.items():
            assert abs(bv - deaths[c][yy] - growth[c][yy]) < 0.15, (c, yy, bv, deaths[c][yy], growth[c][yy])
    write("birthRate.json", record("birthRate", "Sample Registration System bulletins 2014-2024, Table 1 (ORGI)", births,
          "Live births per 1,000 people in the year shown (single-year estimates for every state and UT; the SRS averages "
          "only infant mortality over three years). Jammu & Kashmir includes Ladakh up to 2019; Ladakh is reported separately from 2020. "
          "Dadra & Nagar Haveli and Daman & Diu appear from their 2020 merger. Manipur's 2023 and 2024 estimates rest on a reduced sample (130 SRS units)."))
    tail = (" Single-year estimates for every state and UT. Jammu & Kashmir includes Ladakh up to 2019; Ladakh is reported "
            "separately from 2020. Dadra & Nagar Haveli and Daman & Diu appear from their 2020 merger. Manipur's 2023 and 2024 estimates rest on a reduced sample (130 SRS units).")
    write("deathRate.json", record("deathRate", "Sample Registration System bulletins 2014-2024, Table 1 (ORGI)", deaths,
          "Deaths per 1,000 people in the year shown. A crude rate: states with older populations (Kerala, Tamil Nadu, "
          "Punjab) score higher partly because of their age structure, not worse health." + tail))
    write("naturalGrowth.json", record("naturalGrowth", "Sample Registration System bulletins 2014-2024, Table 1 (ORGI)", growth,
          "Birth rate minus death rate, per 1,000 people: how fast the population grows before migration." + tail))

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

# ---------------------------------------------------------------- PLFS: unemployment and labour force participation
# (0-based) pages of the state tables of LFPR and UR, usual status (ps+ss), age 15+ — the files are md5-pinned
PLFS_PAGES = {2017: (202, 210), 2018: (171, 179), 2019: (180, 188), 2020: (183, 193), 2021: (190, 200),
              2022: (83, 93), 2023: (124, 134)}
def plfs_table(pdf, page, kind):
    """{name: [9 values]} from the State/UT table of usual status (ps+ss), age 15+, for kind 'Labour Force' or 'Unemployment'."""
    t = pdf.pages[page].extract_text() or ""
    head = re.sub(r"\s+", " ", "\n".join(t.splitlines()[:4]))
    assert re.search(rf"Table \(?\d+\)?\s*:\s*{kind}.{{0,60}}usual status \(ps\s*\+\s*ss\) for each State", head, re.I) \
        and re.search(r"age groups?\s*:\s*15 years (and|&) above", head), f"PLFS page {page}: not the {kind} table: {head}"
    lines = t.splitlines()
    rows = {}
    for line in lines[next(i for i, l in enumerate(lines) if l.startswith("(1)")) + 1:]:
        toks = line.split()
        n = 0
        while n < len(toks) and re.fullmatch(r"\d+\.\d", toks[-1 - n]):
            n += 1
        if not n:
            continue
        name = " ".join(toks[:len(toks) - n])
        assert n == 9 or (n == 6 and key(name) == "chandigarh"), f"PLFS {kind}: {line!r}"  # Chandigarh 2023-24: urban only
        rows[name] = [float(x) for x in toks[len(toks) - n:]]
    return rows

def build_plfs(cache):
    import pdfplumber
    ur, lfpr, wlfpr, india = {}, {}, {}, {}
    for y in PLFS:
        with pdfplumber.open(cache / f"plfs-{y}.pdf") as pdf:
            lp, up = PLFS_PAGES[y]
            tables = {"lfpr": plfs_table(pdf, lp, "Labour Force"), "ur": plfs_table(pdf, up, "Unemployment")}
        for which, rows in tables.items():
            for name, v in rows.items():
                m, f, p = v[-3:]  # rural + urban: male, female, person
                assert min(m, f) <= p <= max(m, f), f"PLFS {y} {which} {name}: person {p} not between {m} and {f}"
                if key(name) in ("allindia",):
                    india[(y, which)] = (p, f); continue
                code = code_of(name)
                if code is None:
                    continue  # Dadra & Nagar Haveli and Daman & Diu reported apart before their 2020 merger
                if which == "ur":
                    put(ur, code, str(y), p, f"PLFS {y}")
                else:
                    put(lfpr, code, str(y), p, f"PLFS {y}"); put(wlfpr, code, str(y), f, f"PLFS {y}")
        print(f"plfs {y}: India LFPR {india[(y, 'lfpr')][0]}, women {india[(y, 'lfpr')][1]}, unemployment {india[(y, 'ur')][0]}; "
              f"{sum(str(y) in v for v in ur.values())} states/UTs", file=sys.stderr)
    # Published all-India figures (usual status, 15+): 2017-18 and 2023-24.
    assert india[(2017, "ur")][0] == 6.0 and india[(2017, "lfpr")] == (49.8, 23.3), (india[(2017, "ur")], india[(2017, "lfpr")])
    assert india[(2023, "ur")][0] == 3.2 and india[(2023, "lfpr")] == (60.1, 41.7)
    assert ur["IN-KL"]["2023"] == 7.2 and lfpr["IN-BR"]["2023"] == 53.2 and wlfpr["IN-HP"]["2023"] == 67.6
    assert "2018" not in ur["IN-LA"] and "2019" in ur["IN-LA"] and "2019" not in ur["IN-DH"] and "2020" in ur["IN-DH"]
    assert all(len(v) == 7 for c, v in ur.items() if c not in ("IN-LA", "IN-DH")), "a state is missing a PLFS year"
    src = "Periodic Labour Force Survey, Annual Reports 2017-18 to 2023-24, state/UT tables for usual status (ps+ss), age 15+ (NSO, MoSPI)"
    tail = (" Survey years run July to June (2023 = July 2023 - June 2024). Jammu & Kashmir includes Ladakh up to 2018-19. "
            "Dadra & Nagar Haveli and Daman & Diu appear from their 2020 merger. From 2023-24 Chandigarh is surveyed as wholly urban, so that year covers its towns only.")
    write("unemployment.json", record("unemployment", src, ur,
          "Unemployed people as % of the labour force (those working or looking for work), age 15 and over, usual status "
          "(principal and subsidiary activity). Small states and UTs have small samples, so their year-to-year swings are less certain." + tail))
    write("lfpr.json", record("lfpr", src, lfpr,
          "People working or looking for work as % of all people aged 15 and over, usual status (principal and subsidiary activity)." + tail))
    write("womenLfpr.json", record("womenLfpr", src, wlfpr,
          "Women working or looking for work as % of all women aged 15 and over, usual status (principal and subsidiary activity). "
          "Counts paid and unpaid work in family farms and businesses, but not unpaid housework." + tail))

# ---------------------------------------------------------------- HCES: monthly spending per person
def build_hces(cache):
    import pdfplumber
    rural, urban = {}, {}
    for y, name, statement, india_ru in ((2022, "hces-2022-23-factsheet.pdf", 8, (3773, 6459)),
                                          (2023, "hces-2023-24-factsheet.pdf", 7, (4122, 6996))):
        with pdfplumber.open(cache / name) as pdf:
            pages = [t for t in (p.extract_text() or "" for p in pdf.pages)
                     if re.search(rf"Statement {statement}\s*:\s*Average MPCE for (each|all) State", t)]
        assert len(pages) == 1, f"{name}: {len(pages)} pages with Statement {statement}"
        n = 0
        for line in pages[0].splitlines():
            m = re.fullmatch(r"(.+?) (\d{1,2},\d{3}) (\d{1,2},\d{3})", line.strip())
            if not m:
                continue
            r, u = (int(x.replace(",", "")) for x in m.group(2, 3))
            if key(m.group(1)) == "allindia":
                assert (r, u) == india_ru, f"{name}: India {r}/{u}"; continue
            code = code_of(m.group(1))
            put(rural, code, str(y), r, name); put(urban, code, str(y), u, name); n += 1
        assert n == 36, f"{name}: {n} states/UTs"
    assert rural["IN-SK"]["2023"] == 9377 and urban["IN-SK"]["2023"] == 13927 and rural["IN-CG"]["2022"] == 2466
    src = "Household Consumption Expenditure Survey: Fact Sheets 2022-23 (Statement 8) and 2023-24 (Statement 7) (NSO, MoSPI)"
    tail = (" Average monthly per capita consumption expenditure (MPCE) at current prices, without imputed values of free "
            "items from government schemes. Survey years run August to July (2023 = Aug 2023 - Jul 2024).")
    write("mpceRural.json", record("mpceRural", src, rural, "Rural households: rupees spent per person per month." + tail))
    write("mpceUrban.json", record("mpceUrban", src, urban, "Urban households: rupees spent per person per month." + tail))
    print(f"hces: {len(rural)} states/UTs, 2022-23 and 2023-24", file=sys.stderr)

# ---------------------------------------------------------------- NITI Aayog: multidimensional poverty
def build_mpi(cache):
    import pdfplumber
    with pdfplumber.open(cache / "niti-mpi-2023.pdf") as pdf:
        pages = [t for t in (p.extract_text() or "" for p in pdf.pages)
                 if "NFHS-4 (2015-16) NFHS-5 (2019-21)" in t and "Intensity MPI" in t and "Kerala" in t]
    assert len(pages) == 1, f"MPI: {len(pages)} candidate pages"
    out = {}
    for line in pages[0].splitlines():
        m = re.fullmatch(r"(.+?) ((?:\d+\.\d+%? ?){6})", line.strip())
        if not m:
            continue
        h4, a4, m4, h5, a5, m5 = (float(x.rstrip("%")) for x in m.group(2).split())
        for h, a, mpi in ((h4, a4, m4), (h5, a5, m5)):  # MPI = headcount × intensity
            assert abs(h * a / 1e4 - mpi) <= 0.0011, f"MPI: {m.group(1)}: {h}% × {a}% ≠ {mpi}"
        code = code_of(m.group(1))
        put(out, code, "2015", h4, "MPI"); put(out, code, "2019", h5, "MPI")
    assert set(out) == CODES, sorted(CODES ^ set(out))
    assert out["IN-BR"] == {"2015": 51.89, "2019": 33.76} and out["IN-KL"] == {"2015": 0.70, "2019": 0.55}
    write("mpi.json", record("mpi", "National Multidimensional Poverty Index: A Progress Review 2023 (NITI Aayog), state/UT table", out,
          "Share of people who are multidimensionally poor: deprived in at least a third of 12 weighted indicators of health, "
          "education and living standards (nutrition, child mortality, schooling, cooking fuel, sanitation, water, housing, "
          "electricity, assets, bank account…). Computed by NITI Aayog from NFHS-4 (2015-16) and NFHS-5 (2019-21); "
          "Jammu & Kashmir, Ladakh, and Dadra & Nagar Haveli and Daman & Diu are recomputed for their current borders in both rounds."))
    print("mpi: 36 states/UTs, 2015-16 and 2019-21", file=sys.stderr)

# ---------------------------------------------------------------- MNRE: renewable power capacity
def build_renewables(cache):
    import pdfplumber
    with pdfplumber.open(cache / "mnre-re-statistics-2024-25.pdf") as pdf:
        texts = [t for t in (p.extract_text() or "" for p in pdf.pages)
                 if "Table 8.1" in t and "2017-18 2018-19" in t.replace("\n", " ")]
    assert len(texts) == 2, f"MNRE: Table 8.1 on {len(texts)} pages"
    years = list(range(2017, 2025))
    out, group, totals, others = {}, [], [], None
    for text in texts:
        lines = text.splitlines()
        lines = lines[next(i for i, l in enumerate(lines) if l.replace(" ", "").startswith("STATES/UT")) + 1:]
        pend = None
        for line in lines:
            if line.startswith(("S o Su", "Source", "8.2")):
                break
            toks = []
            for t in line.split():  # rejoin numbers split after their first digit ("1 3382.85")
                if toks and re.fullmatch(r"\d", toks[-1]) and re.fullmatch(r"\d{4}\.\d+", t):
                    toks[-1] += t
                else:
                    toks.append(t)
            nums = [float(t) for t in toks if re.fullmatch(r"\d+(\.\d+)?", t)]
            name = " ".join(t for t in toks if not re.fullmatch(r"\d+(\.\d+)?", t))
            if "REGION" in name.replace(" ", ""):
                continue
            if name in ("Total", "Grand Total"):
                assert len(nums) == 8, line
                if name == "Total":  # each region's total must equal its states, every year
                    for j in range(8):
                        assert abs(sum(v[j] for v in group) - nums[j]) < 0.1, f"MNRE: region total {nums[j]} ≠ its states ({line})"
                    totals.append(nums); group = []
                else:
                    for j in range(8):
                        assert abs(sum(t[j] for t in totals) + others[j] - nums[j]) < 0.2, f"MNRE: grand total, column {j}"
                pend = None
                continue
            if pend and name and not nums:        # a name wrapped onto the next line
                pend[0] += " " + name; continue
            if pend and nums and not name:        # Andaman: the name line carried only the last column
                pend[1][:0] = nums; continue
            if not name:
                continue  # a page number
            pend = [name, nums]
            if name == "Others":
                others = nums; continue
            group.append(nums)  # same list object: later fixes above still land in it
            out[len(out)] = pend
    rows = {}
    for name, nums in out.values():
        assert len(nums) == 8, (name, nums)
        code = code_of(name)
        for y, v in zip(years, nums):
            if code == "IN-LA" and y < 2019:
                continue  # Ladakh was part of J&K until 2019; MNRE prints 0
            put(rows, code, str(y), round(v, 2), "MNRE")
    assert set(rows) == CODES, sorted(CODES ^ set(rows))
    assert rows["IN-RJ"]["2024"] == 34136.34 and rows["IN-GJ"]["2017"] == 9339.45 and rows["IN-AN"]["2017"] == 12.05
    write("renewables.json", record("renewables", "Renewable Energy Statistics 2024-25, Table 8.1 (Ministry of New & Renewable Energy)", rows,
          "Installed renewable power capacity located in the state, in megawatts, at the end of each fiscal year (2024 = 31 March 2025): "
          "solar, wind, small and large hydro, and bio-power. Capacity is counted where it stands, not where its power is used. "
          "Jammu & Kashmir includes Ladakh up to 2018-19. MNRE prints Dadra & Nagar Haveli and Daman & Diu as one row "
          "throughout, including the years before their 2020 merger (capacities add up)."))
    print(f"renewables: 36 states/UTs, 2017-18 to 2024-25, India {sum(r['2024'] for r in rows.values()):,.0f} MW + others", file=sys.stderr)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--cache", type=pathlib.Path, default=pathlib.Path(tempfile.gettempdir()) / "maps-mania-india-sources",
                    help="where downloaded sources are kept (default: %(default)s)")
    a = ap.parse_args()
    OUT.mkdir(exist_ok=True)
    cache = fetch(a.cache)
    build_geo(cache); pop = build_census(cache); build_religion(cache, pop); build_language(cache, pop); build_income(cache); build_srs(cache); build_forest(cache); build_nfhs(cache)
    build_plfs(cache); build_hces(cache); build_mpi(cache); build_renewables(cache)
    print(f"wrote {OUT}", file=sys.stderr)
