"""Generate only public São Paulo municipality geometry for the prototype map."""

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent

# Small local map for use when external street tiles are unavailable.
outline_path = ROOT.parent / "pravida" / "data" / "public" / "sp_outline_simplified.geojson"
if outline_path.exists():
    outline = json.loads(outline_path.read_text(encoding="utf-8"))
    polygons = outline["features"][0]["geometry"]["coordinates"]
    west, east, south, north = -53.110112, -44.161365, -25.358, -19.779656

    def project(point):
        return ((point[0] - west) / (east - west) * 900, (north - point[1]) / (north - south) * 560)

    def simplify(points, tolerance=1.2):
        if len(points) <= 2:
            return points
        first, last = points[0], points[-1]
        dx, dy = last[0] - first[0], last[1] - first[1]
        denominator = dx * dx + dy * dy
        largest, index = 0, 0
        for i, point in enumerate(points[1:-1], 1):
            if denominator:
                fraction = max(0, min(1, ((point[0] - first[0]) * dx + (point[1] - first[1]) * dy) / denominator))
                distance = ((point[0] - first[0] - fraction * dx) ** 2 + (point[1] - first[1] - fraction * dy) ** 2) ** 0.5
            else:
                distance = ((point[0] - first[0]) ** 2 + (point[1] - first[1]) ** 2) ** 0.5
            if distance > largest:
                largest, index = distance, i
        return simplify(points[:index + 1], tolerance)[:-1] + simplify(points[index:], tolerance) if largest > tolerance else [first, last]

    paths = []
    for polygon in polygons:
        ring = polygon[0]
        if len(ring) < 4:
            continue
        points = simplify([project(point) for point in ring])
        paths.append("M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in points) + " Z")
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 560"><path d="{" ".join(paths)}" fill="#c2dcec" stroke="#7ca8c2" stroke-width="1.3"/></svg>'
    (ROOT / "assets" / "sp-outline.svg").write_text(svg, encoding="utf-8")

    municipal_path = ROOT.parent / "pravida" / "data" / "public" / "sp_municipios_simplified.geojson"
    municipal_data = json.loads(municipal_path.read_text(encoding="utf-8"))
    municipalities = []
    for feature in municipal_data["features"]:
        city_paths = []
        all_points = []
        for polygon in feature["geometry"]["coordinates"]:
            for ring in polygon[:1]:
                projected = [project(point) for point in ring]
                all_points.extend(projected)
                if len(projected) > 3:
                    reduced = simplify(projected, .55)
                    city_paths.append("M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in reduced) + " Z")
        if not city_paths:
            continue
        xs = [point[0] for point in all_points]
        ys = [point[1] for point in all_points]
        municipalities.append({
            "ibge": feature["properties"]["CD_MUN"],
            "name": feature["properties"]["NM_MUN"],
            "path": " ".join(city_paths),
            "bounds": [round(min(xs), 2), round(min(ys), 2), round(max(xs), 2), round(max(ys), 2)],
        })
    (ROOT / "map-data.js").write_text(
        "window.PRAVIDA_MAP = " + json.dumps({"bounds": [west, south, east, north], "cities": municipalities}, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Generated local map with {len(municipalities)} municipalities")
