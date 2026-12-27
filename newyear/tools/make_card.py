"""make_card.py: turn one card image into everything the New Year cards need, and add/refresh its cards.json entry.

  python -I newyear/tools/make_card.py <image.jpg|png> --id 01-black-gold-crystal --name "Black Gold Crystal" \
      [--relation Mom,Friend] [--style dark,gold] [--fx twinkle,glitter,snow] [--force]

Writes newyear/public/cards/<id>/:
  card-720.webp the same at 720×1280 (phones pick it through srcset)
  card.webp    1080×1920 (cover crop, centred; smaller art is upscaled with Lanczos + a light unsharp mask)
  thumb.webp   270×480, for the gallery and the maker strip
  twinkle.json the twinkle "mask": the bright spots of the art (fairy lights, glitter, ornament highlights) as
               [x, y, r, b] in 0..1 card units (r = glow radius, b = brightness); the browser pulses them
and suggests theme / text / ribbon colours from the art (light or dark text from the brightness of the centre area,
where the words sit). An existing entry keeps every colour Chris has set by hand unless --force is given.
Needs Pillow (local only, like xmas/tools/make_assets.py).
"""
import argparse
import colorsys
import json
import os

from PIL import Image, ImageFilter, ImageOps, ImageStat

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # newyear/
CARDS = os.path.join(HERE, "public", "cards")
MANIFEST = os.path.join(CARDS, "cards.json")
W, H = 1080, 1920
TW, TH = 270, 480
RELATIONS = ["Mom", "Dad", "Friend", "Love", "Sibling", "Colleague", "Far", "Everyone"]


def pixels(im):
    return list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())


def hexc(rgb):
    return "#%02x%02x%02x" % tuple(max(0, min(255, int(round(c)))) for c in rgb)


def shade(rgb, k):
    """k < 1 darker, k > 1 lighter (towards white)"""
    if k <= 1:
        return tuple(c * k for c in rgb)
    return tuple(c + (255 - c) * (k - 1) for c in rgb)


def lum(rgb):
    r, g, b = (c / 255 for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def dominant_hue(img):
    """average colour of the saturated pixels (the card's accent), or None for a neutral card"""
    small = img.resize((60, 106))
    acc, n = [0.0, 0.0, 0.0], 0
    for px in pixels(small):
        h, l, s = colorsys.rgb_to_hls(*(c / 255 for c in px))
        if s > 0.35 and 0.15 < l < 0.85:
            acc = [a + c for a, c in zip(acc, px)]
            n += 1
    return tuple(a / n for a in acc) if n > 60 else None


def in_box(x, y, b):
    return b[0] <= x <= b[2] and b[1] <= y <= b[3]


def twinkle_points(img, limit=120, scene=None):
    """bright highlights (fairy lights, glitter, ornament shine) on the decorated border: local maxima that stand out
    from their surroundings; the words' area in the middle is left calm.
    scene: a realistic scene card's config. Then: small WARM points anywhere (fairy lights, windows, village lights),
    but never inside the photo spot or the text band, and never on a lantern / candle (those get their own glow)."""
    if scene:
        pl, pt, pw = scene["photo"]
        keep_out = [(pl, pt, pl + pw, pt + pw * 1.25 * 9 / 16), (0.12, scene["ty"] - 0.01, 0.88, scene["ty"] + 0.24)]
        keep_out += [(gx - gr * 0.6, gy - gr * 0.6 * 9 / 16, gx + gr * 0.6, gy + gr * 0.6 * 9 / 16) for gx, gy, gr, *_ in scene.get("glow", [])]
        rgb = img.resize((TW, TH)).load()
    g = ImageOps.grayscale(img.resize((TW, TH)))
    blur = g.filter(ImageFilter.GaussianBlur(1.2))
    wide = g.filter(ImageFilter.GaussianBlur(8))
    px, bg = blur.load(), wide.load()
    vals = sorted(pixels(blur), reverse=True)
    thr = max(140, vals[int(len(vals) * 0.05)]) if scene else max(170, vals[int(len(vals) * 0.02)])
    lift = 14 if scene else 22                                # scenes: smaller, softer lights count too
    pts = []
    for y in range(3, TH - 3):
        for x in range(3, TW - 3):
            v = px[x, y]
            if v < thr or v - bg[x, y] < lift:
                continue                                      # not a highlight: just a bright area (cream, snow)
            if scene:
                if any(in_box(x / TW, y / TH, b) for b in keep_out):
                    continue
                r_, g_, b_ = rgb[x, y]
                if not (r_ >= g_ >= b_ and r_ - b_ > 30):
                    continue                                  # warm lights only (not snow, stars, water)
            elif 0.14 < x / TW < 0.86 and 0.07 < y / TH < 0.76:
                continue                                      # the words' area
            if any(px[x + dx, y + dy] > v for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)):
                continue
            pts.append((v - bg[x, y], v, x, y))
    pts.sort(reverse=True)
    keep = []
    for c, v, x, y in pts:
        if all((x - a) ** 2 + (y - b) ** 2 > (16 if scene else 49) for _, _, a, b in keep):
            keep.append((c, v, x, y))
        if len(keep) >= limit:
            break
    return [[round(x / TW, 4), round(y / TH, 4), round(0.006 + 0.012 * min(1, c / 90), 4), round(v / 255, 2)]
            for c, v, x, y in keep]


def suggest(img):
    """theme + text + ribbon colours from the art"""
    edge = ImageStat.Stat(img.crop((0, 0, W, 160))).mean[:3]
    edge2 = ImageStat.Stat(img.crop((0, H - 160, W, H))).mean[:3]
    centre = ImageStat.Stat(img.crop((int(W * .15), int(H * .08), int(W * .85), int(H * .7)))).mean[:3]
    accent = dominant_hue(img)
    light = lum(centre) > 0.55
    field = ImageStat.Stat(img.crop((int(W * .3), int(H * .25), int(W * .7), int(H * .55)))).mean[:3]   # the card's main colour
    base = (accent or field) if light else field
    bg = shade(base, 0.62 if not light else 0.34)             # the page stays dark (gold UI on top)
    bg2 = shade(base, 0.2 if not light else 0.12)
    if light:                                                 # light art → dark ink, light scrim, bronze foil
        ink = shade(accent or (110, 70, 45), 0.42)
        text = {"t1": hexc(shade(ink, 1.0)), "t2": hexc(shade(ink, 1.25)), "t3": hexc(shade(ink, 0.8)),
                "emb": "#fff8ef", "tsh": "0 1px 0 #fff8",
                "scrim": "radial-gradient(80% 55% at 50% 38%,#fffaf2cc 0%,#fffaf288 60%,transparent 85%)",
                "foil": ["#4a2a16", "#a8754e", "#5e3a24", "#c49068", "#4e2e1a"]}
        band = shade(accent or (196, 160, 138), 0.85)
    else:                                                     # dark art → gold / cream text, dark scrim, gold foil
        text = {"t1": "#f6e2ad", "t2": "#e7c983", "t3": "#f4ead2", "emb": hexc(shade(bg, 0.6)),
                "tsh": "0 2px 10px #000",
                "scrim": f"linear-gradient(180deg,{hexc(shade(bg, .5))}cc 0%,{hexc(shade(bg, .5))}99 50%,{hexc(shade(bg, .5))}66 66%,transparent 85%)",
                "foil": ["#8a6526", "#f7e4a8", "#c79a4c", "#fff6d8", "#b98d43"]}
        band = shade(accent, 0.55) if accent else (24, 23, 27)
    ribbon = {"band": [hexc(shade(band, .45)), hexc(shade(band, 1.25)), hexc(shade(band, .7)), hexc(shade(band, 1.45)), hexc(shade(band, .5))],
              "edge": ["#8a6526", "#f6e2a4", "#9a7230"],
              "bow": [hexc(shade(band, 1.5)), hexc(shade(band, .6)), hexc(shade(band, 1.2)), hexc(shade(band, .35))]}
    return {"theme": {"bg": hexc(bg), "bg2": hexc(bg2)}, "text": text, "ribbon": ribbon, "light": light}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--id", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--relation", default="Everyone")
    ap.add_argument("--style", default="")
    ap.add_argument("--fx", default="twinkle,glitter")
    ap.add_argument("--video", default="")
    ap.add_argument("--scene", default="", help="JSON scene config: a realistic scene card (kind scene)")
    ap.add_argument("--force", action="store_true", help="overwrite colours already in cards.json")
    a = ap.parse_args()

    src = Image.open(a.image).convert("RGB")
    img = ImageOps.fit(src, (W, H), Image.LANCZOS)
    if src.width < W or src.height < H:                       # upscaled (e.g. 941x1672 art): a light unsharp mask
        img = img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=55, threshold=2))
    out = os.path.join(CARDS, a.id)
    os.makedirs(out, exist_ok=True)
    img.save(os.path.join(out, "card.webp"), quality=80, method=6)
    img.resize((720, 1280), Image.LANCZOS).save(os.path.join(out, "card-720.webp"), quality=80, method=6)   # phones (srcset)
    img.resize((TW, TH), Image.LANCZOS).save(os.path.join(out, "thumb.webp"), quality=80, method=6)
    scene = json.loads(a.scene) if a.scene else None
    pts = twinkle_points(img, 160 if scene else 120, scene)
    with open(os.path.join(out, "twinkle.json"), "w", encoding="utf-8") as f:
        json.dump(pts, f, separators=(",", ":"))
    s = suggest(img)
    if scene:                                                 # a photo-real scene: gold words on a soft dark radial scrim
        s["light"] = False
        s["text"] = {"t1": "#fbe7b8", "t2": "#ecd08e", "t3": "#f6ecd6", "emb": "#07060a", "tsh": "0 2px 10px #000",
                     "scrim": "radial-gradient(closest-side,#07081acc,#07081a00)",
                     "foil": ["#8a6526", "#f7e4a8", "#c79a4c", "#fff6d8", "#b98d43"]}

    man = json.load(open(MANIFEST, encoding="utf-8")) if os.path.exists(MANIFEST) else {"cards": []}
    old = next((c for c in man["cards"] if c["id"] == a.id), None)
    rel = [r.strip() for r in a.relation.split(",") if r.strip()]
    entry = {
        "id": a.id, "name": a.name,
        "image": f"{a.id}/card.webp", "image720": f"{a.id}/card-720.webp", "thumb": f"{a.id}/thumb.webp", "twinkle": f"{a.id}/twinkle.json",
        "tags": {"relation": sorted(set(rel + ["Everyone"]), key=lambda r: RELATIONS.index(r) if r in RELATIONS else 99),
                 "style": [x.strip() for x in a.style.split(",") if x.strip()] or (["light"] if s["light"] else ["dark"])},
        "theme": s["theme"], "text": s["text"], "ribbon": s["ribbon"],
        "fx": [x.strip() for x in a.fx.split(",") if x.strip()],
    }
    if a.video:
        entry["video"] = a.video
    if old and not a.force:                                   # keep hand-set colours, tags and fx
        for k in ("theme", "text", "ribbon", "fx", "tags", "video"):
            if k in old:
                entry[k] = old[k]
    if old:
        man["cards"][man["cards"].index(old)] = entry
    else:
        man["cards"].append(entry)
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(man, f, indent=1, ensure_ascii=False)
        f.write("\n")
    kb = os.path.getsize(os.path.join(out, "card.webp")) // 1024
    print(f"{a.id}: card.webp {kb} KB, {len(pts)} twinkle points, {'light' if s['light'] else 'dark'} art "
          f"-> text {entry['text']['t1']}, bg {entry['theme']['bg']}-{entry['theme']['bg2']}{'' if not old or a.force else ' (kept existing colours)'}")


if __name__ == "__main__":
    main()
