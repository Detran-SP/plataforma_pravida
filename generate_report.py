"""Build browser-ready report questions from the Windows-1252 CSV."""

import csv
import json
from pathlib import Path


root = Path(__file__).resolve().parent
source = root / "data" / "relatorio_preliminar.csv"
with source.open(encoding="cp1252", newline="") as file:
    rows = list(csv.reader(file, delimiter=";"))[1:]

# Rows 2–9 of the CSV are mapped to the existing proposal and map fields.
items = []
for line_number, row in enumerate(rows[8:], start=10):
    label = (row[4] or row[1]).strip()
    if not label:
        continue
    items.append({
        "id": f"report_{line_number:02}",
        "section": row[0].strip(),
        "label": label,
        "hint": (row[2] or row[5]).strip(),
        "note": (row[3] or row[7]).strip(),
    })

(root / "report-data.js").write_text(
    "/* Campos do relatório preliminar, extraídos de data/relatorio_preliminar.csv (Windows-1252). */\n"
    + "window.PRAVIDA_REPORT = "
    + json.dumps(items, ensure_ascii=False, indent=2)
    + ";\n",
    encoding="utf-8",
)
print(f"Generated {len(items)} report questions")
