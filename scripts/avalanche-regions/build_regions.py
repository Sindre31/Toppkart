#!/usr/bin/env python3
"""Which Varsom forecast region each tour lies in → lib/avalanche-regions.ts.

The list on /kart shows today's danger level on every row. Asking Varsom per
coordinate would be one request per tour; its RegionSummary endpoint answers
for every region in one. What is missing in between is which region a summit
belongs to, and that does not change from day to day — so it is looked up once
here and committed.

Run after adding or moving a tour (`lib/avalanche-regions.test.ts` fails until
you do):

    python3 scripts/avalanche-regions/build_regions.py

Standard library only. One request per tour to Varsom's open API, a few at a
time. A coordinate outside every region answers `null`, and is written as
`null` — that is a fact about the summit, not a failed lookup. A request that
fails stops the script; a half-written table would read as «outside».
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOURS = ROOT / "lib" / "tours.ts"
OUT = ROOT / "lib" / "avalanche-regions.ts"
BASE = "https://api01.nve.no/hydrology/forecast/avalanche/v6.3.2/api"

ROW = re.compile(r'\{ slug: "([^"]+)",.*?lat: (-?[\d.]+), lng: (-?[\d.]+),')


def region_of(row: tuple[str, str, str]) -> tuple[str, int | None, str | None]:
    slug, lat, lng = row
    day = date.today().isoformat()
    url = f"{BASE}/AvalancheWarningByCoordinates/Simple/{lat}/{lng}/1/{day}/{day}"
    last: Exception | None = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(url, timeout=20) as res:
                payload = json.load(res)
            break
        except Exception as error:  # noqa: BLE001 — retried, then raised
            last = error
    else:
        raise SystemExit(f"{slug}: {last}")
    if not payload:
        return slug, None, None
    return slug, int(payload[0]["RegionId"]), payload[0]["RegionName"]


def main() -> None:
    rows = ROW.findall(TOURS.read_text(encoding="utf-8"))
    if not rows:
        raise SystemExit("found no tours in lib/tours.ts")

    with ThreadPoolExecutor(max_workers=6) as pool:
        found = list(pool.map(region_of, rows))

    names = {rid: name for _, rid, name in found if rid is not None}
    lines = [
        "/** Varsoms varslingsregion for hver tur. Generert av",
        " *  `scripts/avalanche-regions/build_regions.py` — ikke rediger for hånd.",
        " *",
        " *  `null` er en topp utenfor alle regionene. Det er et svar, ikke et hull:",
        " *  en tur som mangler i tabellen feiler testen, en som står med `null` gjør",
        " *  det ikke. */",
        "export const AVALANCHE_REGION: Readonly<Record<string, number | null>> = {",
    ]
    for slug, rid, name in found:
        key = slug if re.fullmatch(r"[a-z_$][\w$]*", slug) else json.dumps(slug)
        lines.append(f"  {key}: {rid if rid is not None else 'null'},{f' // {name}' if name else ''}")
    lines.append("};")
    lines.append("")
    OUT.write_text("\n".join(lines), encoding="utf-8")

    outside = [slug for slug, rid, _ in found if rid is None]
    print(f"{len(found)} tours, {len(names)} regions, {len(outside)} outside: {', '.join(outside) or '–'}", file=sys.stderr)


if __name__ == "__main__":
    main()
