"""Turns the client's site photos into the web images in assets/photos.

Run:  python tools/photos.py <folder with the client's originals>

Every photo here was looked at by a person first. Left out on purpose: the selfie, photos where a
worker's face can be recognised, and near-duplicates. Number plates are blurred, the phone's
camera stamp is cropped off, and re-encoding drops all metadata.
"""
import json
import os
import sys

from PIL import Image, ImageFilter, ImageOps

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "photos")
WIDTHS = (480, 960, 1600)

STAMP = {"bottom": 0.055}  # share of the height that holds the camera stamp

# name: (original, crop {left, top, right, bottom} as shares, [blur boxes as shares])
PHOTOS = {
    "sadah-frame": ("S36", {}, []),
    "sadah-sunrise": ("S49", {}, []),
    "sadah-side": ("S09", {"top": 0.18, "bottom": 0.12}, []),
    "sadah-evening": ("S47", {}, []),
    "sadah-pump": ("S32", {}, [(0.405, 0.695, 0.47, 0.74)]),
    "sadah-slab-day": ("S37", {}, []),
    "sadah-slab-curing": ("S33", {}, []),
    "sadah-slab-night": ("S34", {}, []),
    "sadah-truck": ("S39", {}, []),
    "sadah-blocks": ("S05", {}, []),
    "sadah-walls-a": ("S21", {"bottom": 0.13}, []),
    "sadah-walls-b": ("S20", {"bottom": 0.13}, []),
    "sadah-walls-c": ("S22", {"bottom": 0.13}, []),
    "sadah-corner": ("S48", {}, []),
    "sadah-sign": ("S01", {"bottom": 0.12}, []),
    "khoudh-ground": ("K17", STAMP, []),
    "khoudh-delivery": ("K18", STAMP, []),
    "khoudh-pallets": ("K15", STAMP, []),
    "khoudh-unloading": ("K16", STAMP, []),
    "khoudh-paving-done": ("K14", STAMP, []),
    "khoudh-sanding": ("K12", STAMP, [(0.21, 0.175, 0.285, 0.215)]),
    "khoudh-kerb": ("K11", STAMP, []),
    "khoudh-crane": ("K10", STAMP, [(0.165, 0.43, 0.245, 0.495)]),
    "khoudh-walkway": ("K04", STAMP, []),
    "khoudh-bed": ("K05", {}, []),
    "khoudh-chamber-open": ("K19", {}, []),
    "khoudh-chamber-slab": ("K20", {}, []),
}


def main():
    index = json.load(open(os.path.join(SRC, "index.json"), encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    sizes = {}
    for name, (code, crop, blurs) in PHOTOS.items():
        im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, index[code]))).convert("RGB")
        w, h = im.size
        for l, t, r, b in blurs:
            box = (int(l * w), int(t * h), int(r * w), int(b * h))
            im.paste(im.crop(box).filter(ImageFilter.GaussianBlur(14)), box)
        im = im.crop((
            int(crop.get("left", 0) * w),
            int(crop.get("top", 0) * h),
            int((1 - crop.get("right", 0)) * w),
            int((1 - crop.get("bottom", 0)) * h),
        ))
        made = []
        for width in WIDTHS:
            if width > im.width and made:
                break
            width = min(width, im.width)
            out = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
            out.save(os.path.join(OUT, f"{name}-{width}.webp"), quality=78, method=6)
            made.append(width)
        sizes[name] = {"w": im.width, "h": im.height, "widths": made}
    with open(os.path.join(OUT, "sizes.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(sizes, f, indent=1)
    print(len(sizes), "photos")


main()
