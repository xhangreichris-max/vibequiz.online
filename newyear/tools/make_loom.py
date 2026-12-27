"""make_loom.py: the Festive Loom textures for the web (from newyear/loom-src/, the original PNGs, never deployed).

  python -I newyear/tools/make_loom.py      → newyear/public/loom/

  bow.webp           the handwoven bow, cropped to its visible part, ~900 px, with transparency (≤ 400 KB)
  bow-twinkle.json   its fairy-light highlights [x, y, r, b] (0..1 of the bow image), pulsed like the card twinkles
  tile-h.webp        the ribbon tile (stripes along the length), cropped to the band, for the horizontal bands
  tile-v.webp        the same tile turned 90° for the vertical bands (≤ 250 KB each)
  fabric-sunrise.webp / fabric-ember.webp   the two cloth panels, 720×1280 (≤ 300 KB)
Festive Loom is our own collection, inspired by handloom weaving; it is not a copy or a name of any real shawl.
"""
import json
import os

from PIL import Image, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(HERE, "loom-src"), os.path.join(HERE, "public", "loom")


def save_webp(im, name, limit_kb, q=84):
    path = os.path.join(OUT, name)
    while True:
        im.save(path, "WEBP", quality=q, method=6)
        kb = os.path.getsize(path) // 1024
        if kb <= limit_kb or q <= 50:
            break
        q -= 6
    print(f"  {name}: {im.size[0]}x{im.size[1]}, {kb} KB (q{q})")


def highlights(im, limit=40):
    """bright small spots inside the bow (fairy lights, bells), local maxima that stand out from their surroundings"""
    W = 300
    small = im.resize((W, round(im.height * W / im.width)))
    a = small.getchannel("A")
    g = ImageOps.grayscale(small.convert("RGB")).filter(ImageFilter.GaussianBlur(1))
    wide = g.filter(ImageFilter.GaussianBlur(6))
    px, bg, al = g.load(), wide.load(), a.load()
    pts = []
    for y in range(3, small.height - 3):
        for x in range(3, W - 3):
            v = px[x, y]
            if al[x, y] < 200 or v < 200 or v - bg[x, y] < 25:
                continue
            if any(px[x + dx, y + dy] > v for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)):
                continue
            pts.append((v - bg[x, y], v, x, y))
    pts.sort(reverse=True)
    keep = []
    for c, v, x, y in pts:
        if all((x - p) ** 2 + (y - q) ** 2 > 36 for _, _, p, q in keep):
            keep.append((c, v, x, y))
        if len(keep) >= limit:
            break
    return [[round(x / W, 4), round(y / small.height, 4), round(0.012 + 0.02 * min(1, c / 80), 4), round(v / 255, 2)] for c, v, x, y in keep]


def main():
    os.makedirs(OUT, exist_ok=True)
    bow = Image.open(os.path.join(SRC, "loom-bow.png")).convert("RGBA")
    bow = bow.crop(bow.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    k = 900 / max(bow.size)
    bow = bow.resize((round(bow.width * k), round(bow.height * k)), Image.LANCZOS)
    save_webp(bow, "bow.webp", 400)
    pts = highlights(bow)
    with open(os.path.join(OUT, "bow-twinkle.json"), "w", encoding="utf-8") as f:
        json.dump({"w": bow.width, "h": bow.height, "points": pts}, f, separators=(",", ":"))
    print(f"  bow-twinkle.json: {len(pts)} points")

    tile = Image.open(os.path.join(SRC, "loom-ribbon-tile.png")).convert("RGBA")
    tile = tile.crop(tile.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    k = 160 / tile.height
    tile = tile.resize((round(tile.width * k), 160), Image.LANCZOS)
    save_webp(tile, "tile-h.webp", 250)
    save_webp(tile.rotate(90, expand=True), "tile-v.webp", 250)

    for name in ("sunrise", "ember"):
        fab = Image.open(os.path.join(SRC, f"loom-fabric-{name}.png")).convert("RGB")
        save_webp(ImageOps.fit(fab, (720, 1280), Image.LANCZOS), f"fabric-{name}.webp", 300, q=80)


if __name__ == "__main__":
    main()
