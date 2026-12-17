"""Build planner city centers from a downloaded 2024 Census places Gazetteer ZIP."""
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path

cities = {}
with zipfile.ZipFile(sys.argv[1]) as archive:
    with archive.open(archive.namelist()[0]) as src:
        rows = csv.reader(io.TextIOWrapper(src, encoding="latin1"), delimiter="\t")
        next(rows)
        for state, _, _, place, *rest in rows:
            name = re.sub(r" (?:CDP|city|village|town|borough|municipality|urban county|consolidated government)(?: \(balance\))?$", "", place)
            cities[name + ", " + state] = [round(float(v), 3) for v in rest[-2:]]
cities["Lexington, KY"] = cities["Lexington-Fayette, KY"]
cities["Nashville, TN"] = cities["Nashville-Davidson metropolitan government (balance), TN"]
# Township in Morris County, NJ, outside the Gazetteer's incorporated places.
cities["Mt. Olive, NJ"] = [40.87, -74.74]
Path("docs/planner/cities.json").write_text(json.dumps(cities, sort_keys=True, separators=(",", ":")))
