"""Pinterest images (1000×1500) for the luxe keyword pages, from each page's "pin" data.

  python -I xmas/tools/make_pins.py                     → every page with "pin" data
  python -I xmas/tools/make_pins.py wishes/new-year-2027/ → only these pages
  → xmas/public/og/pin/<page>.jpg (commit them; the deploy has no Pillow)

Look: the season background (pin-bg-luxe / pin-bg-newyear when delivered, else the velvet hero), the pin title in
Playfair Display, the sub line in Montserrat, one sample item on a tilted paper card with the gold seal, and the site
address. Text is fitted to the width, never cut. The greeting follows the page's season (Happy New Year for "newyear").
pin data: {"title", "sub" ({n} = item count), "sample_ref" (a verse) | "sample" {text, ref} | "image" (a theme: the
finished card image instead of a paper card)}; no sample → the page's first item.
"""

import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
XMAS = os.path.dirname(HERE)
PUB = os.path.join(XMAS, "public")
LUXE = os.path.join(PUB, "art", "luxe")
OUT = os.path.join(PUB, "og", "pin")
W, H = 1000, 1500
FONT = {k: os.path.join(PUB, "fonts", f) for k, f in
        {"display": "playfair-display-latin.woff2", "ui": "montserrat-latin.woff2", "script": "great-vibes-latin.woff2"}.items()}


def font(kind, size, weight=None):
    f = ImageFont.truetype(FONT[kind], size)
    if weight:
        try:
            f.set_variation_by_axes([weight])
        except Exception:
            pass
    return f


def wrap(draw, text, f, max_w):
    words, lines, line = text.split(), [], ""
    for w in words:
        t = (line + " " + w).strip()
        if draw.textlength(t, font=f) > max_w and line:
            lines.append(line); line = w
        else:
            line = t
    return lines + ([line] if line else [])


def fit(draw, text, kind, weight, max_w, max_lines, start, stop=24):
    for size in range(start, stop, -2):
        f = font(kind, size, weight)
        lines = wrap(draw, text, f, max_w)
        if len(lines) <= max_lines:
            return f, lines, size
    return f, lines, size


def midnight():
    """New Year placeholder until pin-bg-newyear / bg-midnight-newyear arrive: a midnight-blue glow with gold specks."""
    import random
    im = Image.new("RGB", (W, H), (6, 12, 31))
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse((-300, -700, W + 300, 900), fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(220))
    im = Image.composite(Image.new("RGB", (W, H), (27, 44, 92)), im, glow)
    specks = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(specks)
    rnd = random.Random(2027)
    for _ in range(70):
        x, y, r = rnd.randrange(W), rnd.randrange(0, 520), rnd.choice((2, 3, 4, 6, 9))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(230, 200, 119, rnd.randrange(40, 150)))
    specks = specks.filter(ImageFilter.GaussianBlur(2))
    im.paste(specks, (0, 0), specks)
    return im


# Backgrounds with a drawn frame for the text: (left, top, right, bottom) in the 1000×1500 pin (measured on the art).
FRAMES = {"pin-bg-newyear": (132, 210, 856, 1184)}


def background(season):
    """→ (image, frame box or None)"""
    slots = ["pin-bg-newyear", "bg-midnight-newyear"] if season == "newyear" else ["pin-bg-luxe", "bg-velvet-hero"]
    for slot in slots:
        for w in (1000, 1024, 800):
            p = os.path.join(LUXE, f"{slot}-{w}.webp")
            if os.path.exists(p):
                im = Image.open(p).convert("RGB")
                s = max(W / im.width, H / im.height)
                im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
                l, t = (im.width - W) // 2, 0
                return im.crop((l, t, l + W, t + H)), FRAMES.get(slot)
    return (midnight() if season == "newyear" else Image.new("RGB", (W, H), (94, 18, 36))), None


def paper_card(text, ref, w=760):
    paper = os.path.join(LUXE, "tex-paper-embossed-768.webp")
    card = Image.open(paper).convert("RGB").resize((w, w * 2 // 3)) if os.path.exists(paper) else Image.new("RGB", (w, w * 2 // 3), (243, 234, 216))
    d = ImageDraw.Draw(card)
    d.rectangle((14, 14, card.width - 15, card.height - 15), outline=(201, 162, 74), width=3)
    f, lines, size = fit(d, f"“{text}”", "display", 600, card.width - 120, 5, 46, 26)
    lh = size * 1.38
    total = len(lines) * lh + (60 if ref else 0)
    y = (card.height - total) / 2
    for ln in lines:
        d.text((card.width / 2, y), ln, font=f, fill=(43, 26, 18), anchor="ma"); y += lh
    if ref:
        d.text((card.width / 2, y + 18), ref, font=font("ui", 28, 600), fill=(122, 28, 46), anchor="ma")
    return card


def card_image(theme, w=560):
    """kind "images": the finished card (art/wishes/<theme>-preview.webp) with a thin gold edge."""
    src = os.path.join(PUB, "art", "wishes", f"{theme}-preview.webp")
    im = Image.open(src).convert("RGB")
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    ImageDraw.Draw(im).rectangle((0, 0, im.width - 1, im.height - 1), outline=(201, 162, 74), width=3)
    return im


def make(page, season="christmas"):
    pin = page["pin"]
    season = page.get("season") or season
    im, frame = background(season)
    # the text column: the art's frame if it has one, else the whole pin
    fx0, fy0, fx1, fy1 = frame or (70, 250, W - 70, H - 200)
    mid, fw = (fx0 + fx1) / 2, fx1 - fx0
    shade = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shade).rectangle((0, 0, W, H), fill=70)
    im = Image.composite(Image.new("RGB", (W, H), (20, 3, 8)), im, shade)
    d = ImageDraw.Draw(im)
    greeting = "Happy New Year" if season == "newyear" else "Merry Christmas"
    d.text((mid, fy0 - 110 if frame else 120), greeting, font=font("script", 84), fill=(230, 200, 119), anchor="ma")
    f, lines, size = fit(d, pin["title"], "display", 700, fw - (70 if frame else 0), 3, 104 if frame else 112, 60)
    y = fy0 + 50 if frame else 250
    for ln in lines:
        d.text((mid, y), ln, font=f, fill=(243, 234, 216), anchor="ma"); y += size * 1.08
    fs, sub, ss = fit(d, pin["sub"], "ui", 500, fw - (60 if frame else 40), 2, 40 if frame else 42, 28)
    y += 26
    for ln in sub:
        d.text((mid, y), ln, font=fs, fill=(243, 234, 216, 200), anchor="ma"); y += ss * 1.35
    # one sample item on a tilted paper card (or, for an images page, one finished card image)
    if pin.get("image"):   # as tall as the space between the sub line and the footer allows
        card = card_image(pin["image"], int((H - 230 - (y + 60)) * 540 / 960))
    else:
        item = pin.get("sample") or {}
        card = paper_card(item.get("text", ""), item.get("ref"), fw - 90 if frame else 760)
    sh = Image.new("RGBA", (card.width + 80, card.height + 80), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rectangle((40, 50, card.width + 40, card.height + 50), fill=(10, 2, 4, 170))
    sh = sh.filter(ImageFilter.GaussianBlur(18))
    cx, cy = int(mid), (int(y) + 50 if pin.get("image") else max(int(y) + 70, 760)) + card.height // 2
    if frame:   # inside the frame, near its bottom edge
        cy = max(int(y) + 40 + card.height // 2, fy1 - 40 - card.height // 2)
    if cy + card.height // 2 > H - 200:   # a tall card image: keep the footer lines clear
        cy = H - 200 - card.height // 2
    rot = card.convert("RGBA").rotate(-3, expand=True, resample=Image.BICUBIC)
    srot = sh.rotate(-3, expand=True, resample=Image.BICUBIC)
    im.paste(srot, (cx - srot.width // 2, cy - srot.height // 2 + 10), srot)
    im.paste(rot, (cx - rot.width // 2, cy - rot.height // 2), rot)
    seal = os.path.join(LUXE, "deco-wax-seal-256.webp")
    if os.path.exists(seal) and not pin.get("image"):
        s = Image.open(seal).convert("RGBA").resize((150, 137))
        im.paste(s, (cx + card.width // 2 - 130, cy - card.height // 2 - 60), s)
    d.text((W / 2, H - 150), "Free animated e-cards" if season == "newyear" else "Free animated Christmas e-cards", font=font("ui", 34, 600), fill=(243, 234, 216), anchor="ma")
    d.text((W / 2, H - 100), "vibequiz.online/xmas", font=font("ui", 34, 700), fill=(230, 200, 119), anchor="ma")
    return im


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.path.insert(0, HERE)
    import importlib.util
    spec = importlib.util.spec_from_file_location("seo_pages", os.path.join(HERE, "seo_pages.py"))
    sp = importlib.util.module_from_spec(spec); spec.loader.exec_module(sp)
    os.makedirs(OUT, exist_ok=True)
    verses = {k: v for k, v in json.load(open(os.path.join(XMAS, "data", "verses.json"), encoding="utf-8")).items() if not k.startswith("_")}
    only = set(sys.argv[1:])
    n = 0
    for page in sp.load_pages():
        if "pin" not in page or (only and page["path"] not in only):
            continue
        pin = dict(page["pin"])
        page = dict(page, pin=pin)
        count = sum(1 for it in page.get("items", []) if not (isinstance(it, dict) and "h" in it))
        pin["sub"] = pin["sub"].replace("{n}", str(count))
        if "sample" not in pin and "image" not in pin:   # default sample: the page's first item
            first = pin.get("sample_ref") or next(it for it in page["items"] if not (isinstance(it, dict) and "h" in it))
            if page.get("kind") == "verses":
                ref = first["ref"] if isinstance(first, dict) else first
                v = verses[ref]; pin["sample"] = {"text": v[1] if isinstance(v, list) else v, "ref": f"{ref} (KJV)"}
            else:
                pin["sample"] = {"text": first} if isinstance(first, str) else {"text": first.get("t", ""), "ref": first.get("by", "").split(",")[0]}
        out = os.path.join(OUT, sp.og_file(page) + ".jpg")
        make(page).save(out, "JPEG", quality=84, optimize=True, progressive=True)
        print(f"  pin: {os.path.relpath(out, XMAS)} ({os.path.getsize(out) // 1024} KB)")
        n += 1
    print(f"{n} pin image(s)")


if __name__ == "__main__":
    main()
