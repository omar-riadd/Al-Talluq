"""Cuts the AI-made 2x2 sheets into one illustration per completed project.

Run:  python tools/illustrations.py <folder with 0.png, 1.png, ...>

The website labels each of them "Illustration" and says they are AI-made. They must never be used
without that label, and never for the two current projects, which have real photos.
"""
import os
import sys

from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "illustrations")

# One row per sheet: top left, top right, bottom left, bottom right
SHEETS = [
    ("fisheries-department-salalah", "zakhar-school", "western-roads-interlock", "recreation-centre-interlock"),
    ("housing-units", "sur-fishing-port-walkway", "sahal-hamran-housing", "ghado-school-classrooms"),
    ("mirbat-fish-market", "parthenium-control-2023", "parthenium-control-2024", "parthenium-control-2025"),
    ("al-ebdaa-school-saham", "raysut-fish-market", "salalah-park-walkway", "sohar-planting-zone-d"),
    ("salalah-planting-zone-10", "zawiyah-stormwater", "raysut-mughsayl-cleaning", "al-wafa-hydrotherapy"),
    ("mughsayl-beach-cleanup", "craft-authority-cleaning", "new-salalah-cleaning", "mesquite-itin-qaftoot"),
    ("mesquite-taqah-mamurah", "national-immunisation-workers", "bahr-al-arab-school-duqm", "awqad-health-centre"),
    ("shinas-gardening", "cleaning-zones-1-2", "itin-events-fence", "tree-planting-pits"),
    ("green-belt-taqah", "green-belt-mirbat", "mirbat-winter-market-interlock", "wusta-rest-house"),
    ("zakhar-school-facilities", "sohar-gardening", "cyclone-repairs-wall", None),
]


def bands(is_white):
    """Runs of picture between the white gutters: [(start, end), ...]"""
    runs, start = [], None
    for i, white in enumerate(is_white + [True]):
        if not white and start is None:
            start = i
        if white and start is not None:
            if i - start > len(is_white) // 5:
                runs.append((start, i))
            start = None
    return runs


def split(im):
    grey = im.convert("L")
    small = grey.resize((im.width, 200)).load()
    cols = [all(small[x, y] > 246 for y in range(200)) for x in range(im.width)]
    small = grey.resize((200, im.height)).load()
    rows = [all(small[x, y] > 246 for x in range(200)) for y in range(im.height)]
    xs, ys = bands(cols), bands(rows)
    if len(xs) != 2 or len(ys) != 2:
        raise SystemExit(f"cannot find the four pictures: {xs} {ys}")
    inset = 6  # stay clear of the gutter's soft edge
    return [im.crop((l + inset, t + inset, r - inset, b - inset)) for t, b in ys for l, r in xs]


def main():
    os.makedirs(OUT, exist_ok=True)
    made = 0
    for number, names in enumerate(SHEETS):
        path = os.path.join(SRC, f"{number}.png")
        if not os.path.exists(path):
            continue
        for name, part in zip(names, split(Image.open(path).convert("RGB"))):
            if name is None:
                continue
            height = round(part.width * 3 / 4)  # the same 4:3 shape for every card
            top = max(0, (part.height - height) // 2)
            part = part.crop((0, top, part.width, min(part.height, top + height)))
            for width in (480, 960):
                part.resize((width, width * 3 // 4), Image.LANCZOS).save(
                    os.path.join(OUT, f"{name}-{width}.webp"), quality=76, method=6
                )
            made += 1
    print(made, "illustrations")


main()
