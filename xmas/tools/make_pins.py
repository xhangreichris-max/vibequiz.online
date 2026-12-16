"""Pinterest images (1000×1500) for the luxe keyword pages: TWO per page, in different layouts, from each page's
"pin" data.

  python -I xmas/tools/make_pins.py                       → every page with "pin" data
  python -I xmas/tools/make_pins.py wishes/new-year-2027/ → only these pages
  → xmas/public/og/pin/<page>.jpg and <page>-2.jpg (commit them; the deploy has no Pillow)

Every pin shows a photo or a phone mockup (the fictional AI sample families, labelled as samples on the site) and the
page title, and ends with the site address. Layouts, rotated across pages so neighbours differ:
  phone    the mock-phone-flat scene; a card (family photo + greeting + one line) drawn onto its screen; title below
  list     "{n} …": three short lines from the page, numbered, and a round family photo
  collage  three family photos as prints, the title above
  card     one family photo as a print beside a sample line from the page
Christmas pins are drawn on pin-bg-luxe (the paper card on velvet, dark ink), New Year pages on pin-bg-newyear (the
glowing frame, light ink) with the gold star seal instead of the tree. Text is fitted, never cut.
Every pin is CHECKED after drawing (check()): each text line, photo and seal is recorded; text may not overlap a photo,
a seal or another text block, may not leave the canvas or the layout's safe box, and nothing may sit on the art's bow,
pine or frame edge. A pin that fails is drawn again with smaller type (down to 72 %); one that still fails is listed.
pin data: {"title", "sub" ({n} = item count), "sample_ref" | "sample" {text, ref}, "image" (a theme: the phone shows
that finished card), "layouts" (optional: force the two layouts)}.
"""

import json
import os
import sys
import zlib

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
XMAS = os.path.dirname(HERE)
PUB = os.path.join(XMAS, "public")
LUXE = os.path.join(PUB, "art", "luxe")
OUT = os.path.join(PUB, "og", "pin")
W, H = 1000, 1500
FONT = {k: os.path.join(PUB, "fonts", f) for k, f in
        {"display": "playfair-display-latin.woff2", "ui": "montserrat-latin.woff2", "script": "great-vibes-latin.woff2"}.items()}

REG = []          # what the current pin drew: (kind "text" | "pic" | "deco", (x0, y0, x1, y1), tag)
TAG = ["body"]    # the block being drawn (texts of different blocks may not overlap)
OFF = [0, 0]      # drawing on a part (the phone screen): its offset in the pin
SHRINK = [1.0]    # type scale for the auto-fit retries


def tag(t):
    TAG[0] = t


class Rec(ImageDraw.ImageDraw):
    """ImageDraw that records the box of everything it writes."""
    def text(self, xy, text, *a, **k):
        if text.strip():
            bb = self.textbbox(xy, text, font=k.get("font"), anchor=k.get("anchor"))
            REG.append(("text", (bb[0] + OFF[0], bb[1] + OFF[1], bb[2] + OFF[0], bb[3] + OFF[1]), TAG[0]))
        return super().text(xy, text, *a, **k)

    def ellipse(self, xy, *a, **k):
        REG.append(("text", (xy[0] + OFF[0], xy[1] + OFF[1], xy[2] + OFF[0], xy[3] + OFF[1]), TAG[0]))
        return super().ellipse(xy, *a, **k)


def Draw(im):
    return Rec(im)


PAIRS = [("phone", "list"), ("collage", "card"), ("list", "collage"), ("card", "phone"), ("phone", "collage"), ("list", "card")]

# Per season: the background slot, the safe content box (clear of the art's bow, pine and frame), ink, and where the
# greeting and the footer go. Boxes are in the 1000×1500 pin, measured on the art.
LOOK = {
    "christmas": dict(bg="pin-bg-luxe", box=(130, 350, 870, 1190), corner=(700, 1050),   # corner: pine below/right of it
                      title=(94, 18, 36), body=(43, 26, 18), soft=(107, 85, 70), accent=(142, 107, 34),
                      greet=("Merry Christmas", (866, 240), 62, "rm"), foot=(292, 1354, 1400), seal="deco-wax-seal-256.webp",
                      avoid=[(0, 0, 485, 340), (715, 1035, W, H), (555, 1225, W, H)]),   # bow + bell; the pine
    "newyear": dict(bg="pin-bg-newyear", box=(176, 250, 812, 1150), corner=None,
                    title=(243, 234, 216), body=(243, 234, 216), soft=(214, 206, 188), accent=(230, 200, 119),
                    greet=("Happy New Year", (494, 100), 84, "mm"), foot=(500, 1350, 1400), seal="deco-seal-star-256.webp",
                    avoid=[]),
}
PHONE = dict(screen=(300, 280, 698, 1094), radius=46, island=(443, 292, 556, 324))   # mock-phone-flat at 1000×1500


# ── type ──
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
    start = max(stop + 2, int(start * SHRINK[0]))
    for size in range(start, stop, -2):
        f = font(kind, size, weight)
        lines = wrap(draw, text, f, max_w)
        if len(lines) <= max_lines:
            return f, lines, size
    return f, lines, size


def text_block(d, lines, f, size, x, y, fill, lh=1.12, anchor="ma"):
    for ln in lines:
        d.text((x, y), ln, font=f, fill=fill, anchor=anchor)
        y += size * lh
    return y


# ── pictures ──
def art(slot_file):
    p = os.path.join(LUXE, slot_file)
    return Image.open(p).convert("RGBA") if os.path.exists(p) else None


def cover(slot, w=1000):
    for cand in (f"{slot}-{w}.webp", f"{slot}-1024.webp", f"{slot}-800.webp"):
        p = os.path.join(LUXE, cand)
        if os.path.exists(p):
            return ImageOps.fit(Image.open(p).convert("RGB"), (W, H), Image.LANCZOS, centering=(.5, 0))
    return None


def family(n):
    return Image.open(os.path.join(LUXE, f"sample-family-{n}-720.webp")).convert("RGB")


def shadowed(im, piece, cx, cy, rot=0, blur=16, alpha=150, drop=14):
    """Paste an RGBA piece centred at (cx, cy), turned by rot degrees, with a soft shadow under it."""
    piece = piece.convert("RGBA")
    sh = Image.new("RGBA", (piece.width + 80, piece.height + 80), (0, 0, 0, 0))
    a = piece.getchannel("A").point(lambda v: alpha if v > 10 else 0)
    sh.paste((12, 3, 6, 255), (40, 40), a)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    if rot:
        piece = piece.rotate(rot, expand=True, resample=Image.BICUBIC)
        sh = sh.rotate(rot, expand=True, resample=Image.BICUBIC)
    im.paste(sh, (int(cx - sh.width / 2), int(cy - sh.height / 2 + drop)), sh)
    x, y = int(cx - piece.width / 2), int(cy - piece.height / 2)
    im.paste(piece, (x, y), piece)
    bb = piece.getchannel("A").getbbox() or (0, 0, piece.width, piece.height)
    REG.append(("pic", (x + bb[0], y + bb[1], x + bb[2], y + bb[3]), "photo"))


def print_photo(n, w, ratio=1.2, caption=None):
    """A photo print: cream border, deeper at the bottom."""
    pw, ph = w - 28, int((w - 28) * ratio)
    pr = Image.new("RGBA", (w, ph + 14 + 54), (250, 246, 236, 255))
    pr.paste(ImageOps.fit(family(n), (pw, ph), Image.LANCZOS, centering=(.5, .35)), (14, 14))
    if caption:
        ImageDraw.Draw(pr).text((w / 2, ph + 14 + 27), caption, font=font("script", 34), fill=(94, 18, 36), anchor="mm")
    return pr


def round_photo(n, d_):
    ph = ImageOps.fit(family(n), (d_, d_), Image.LANCZOS, centering=(.5, .35)).convert("RGBA")
    m = Image.new("L", (d_ * 4, d_ * 4), 0)
    ImageDraw.Draw(m).ellipse((0, 0, d_ * 4 - 1, d_ * 4 - 1), fill=255)
    ph.putalpha(m.resize((d_, d_), Image.LANCZOS))
    ring = Image.new("RGBA", (d_ + 16, d_ + 16), (0, 0, 0, 0))
    ImageDraw.Draw(ring).ellipse((0, 0, d_ + 15, d_ + 15), fill=(201, 162, 74, 255))
    ring.paste(ph, (8, 8), ph)
    return ring


def seal(look, size=140):
    s = art(look["seal"])
    return s.resize((size, round(size * s.height / s.width)), Image.LANCZOS) if s else None


# ── the parts every layout shares ──
def base(look, slot=None):
    im = cover(slot or look["bg"])
    if im is None:   # the art isn't delivered: a plain ground in the season's colour
        im = Image.new("RGB", (W, H), (6, 12, 31) if look is LOOK["newyear"] else (94, 18, 36))
    return im


def greeting(d, look):
    text, (x, y), size, anchor = look["greet"]
    tag("greet")
    d.text((x, y), text, font=font("script", size), fill=look["accent"], anchor=anchor)


def footer(d, look, season):
    x, y1, y2 = look["foot"]
    line = "Free animated e-cards" if season == "newyear" else "Free animated Christmas e-cards"
    tag("foot")
    for dx, dy in ((2, 2), (0, 0)):
        col = (10, 2, 4) if dx else None
        d.text((x + dx, y1 + dy), line, font=font("ui", 28, 600), fill=col or (243, 234, 216), anchor="ma")
        d.text((x + dx, y2 + dy), "vibequiz.online/xmas", font=font("ui", 36, 700), fill=col or (230, 200, 119), anchor="ma")


def heading(d, look, title, sub, top=None, max_lines=3):
    x0, y0, x1, _ = look["box"]
    mid, bw = (x0 + x1) / 2, x1 - x0
    tag("head")
    f, lines, size = fit(d, title, "display", 700, bw - 20, max_lines, 92, 50)
    y = text_block(d, lines, f, size, mid, top or y0, look["title"], 1.08)
    if sub:
        tag("sub")
        fs, sl, ss = fit(d, sub, "ui", 500, bw - 40, 2, 36, 26)
        y = text_block(d, sl, fs, ss, mid, y + 18, look["soft"], 1.3)
    return y


# ── layouts ──
def lay_phone(info, look):
    im = base(look, "mock-phone-flat")
    x0, y0, x1, y1 = PHONE["screen"]
    sw, sh = x1 - x0, y1 - y0
    scr = Image.new("RGB", (sw, sh), (247, 240, 226))
    paper = os.path.join(LUXE, "tex-paper-embossed-768.webp")
    if os.path.exists(paper):
        scr = ImageOps.fit(Image.open(paper).convert("RGB"), (sw, sh), Image.LANCZOS)
    if info.get("image"):   # an images page: the finished card itself on the screen
        scr = ImageOps.fit(Image.open(os.path.join(PUB, "art", "wishes", f"{info['image']}-preview.webp")).convert("RGB"), (sw, sh), Image.LANCZOS)
    else:
        OFF[:] = [x0, y0]
        ph_h = int(sh * .56)
        scr.paste(ImageOps.fit(family(info["photos"][0]), (sw, ph_h), Image.LANCZOS, centering=(.5, .35)), (0, 0))
        d = Draw(scr)
        d.rectangle((0, ph_h, sw, ph_h + 3), fill=(201, 162, 74))
        tag("scr-greet")
        d.text((sw / 2, ph_h + 52), info["greet"], font=font("script", 50), fill=(142, 107, 34), anchor="mm")
        tag("scr-line")
        f, lines, size = fit(d, info["short"], "display", 600, sw - 56, 5, 30, 18)
        text_block(d, lines, f, size, sw / 2, ph_h + 98, (43, 26, 18), 1.35)
        bf = font("ui", 22, 700)
        tw = d.textlength("Open card", font=bf)
        gx = sw / 2 - (16 + 12 + tw) / 2        # ▶ (16 px) + a 12 px gap + the words, centred as one
        d.rounded_rectangle((gx - 22, sh - 74, gx + 16 + 12 + tw + 22, sh - 30), radius=22, fill=(201, 162, 74))
        REG.append(("pic", (gx - 22 + x0, sh - 74 + y0, gx + 50 + tw + x0, sh - 30 + y0), "scr-button"))
        d.polygon([(gx, sh - 62), (gx, sh - 42), (gx + 16, sh - 52)], fill=(42, 22, 6))
        tag("scr-button-label")
        d.text((gx + 28, sh - 52), "Open card", font=bf, fill=(42, 22, 6), anchor="lm")
        OFF[:] = [0, 0]
    m = Image.new("L", (sw * 3, sh * 3), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, sw * 3 - 1, sh * 3 - 1), radius=PHONE["radius"] * 3, fill=255)
    im.paste(scr, (x0, y0), m.resize((sw, sh), Image.LANCZOS))
    d = Draw(im)
    d.rounded_rectangle(PHONE["island"], radius=16, fill=(8, 8, 10))
    # the title on a dark band at the bottom
    band = Image.new("L", (W, H), 0)
    bd = ImageDraw.Draw(band)
    for y in range(1080, H):
        bd.line((0, y, W, y), fill=min(225, int((y - 1080) * 1.6)))
    im = Image.composite(Image.new("RGB", (W, H), (26, 4, 10)), im, band)
    d = Draw(im)
    tag("head")
    f, lines, size = fit(d, info["title"], "display", 700, W - 120, 2, 76, 46)
    y = text_block(d, lines, f, size, W / 2, 1170, (243, 234, 216), 1.06)
    tag("sub")
    d.text((W / 2, max(y + 22, 1330)), info["sub"], font=fit(d, info["sub"], "ui", 500, W - 160, 1, 32, 22)[0], fill=(230, 200, 119), anchor="ma")
    tag("foot")
    d.text((W / 2, 1420), "vibequiz.online/xmas", font=font("ui", 36, 700), fill=(243, 234, 216), anchor="ma")
    return im


def lay_list(info, look, season):
    im = base(look)
    d = Draw(im)
    greeting(d, look)
    x0, y0, x1, y1 = look["box"]
    mid = (x0 + x1) / 2
    y = heading(d, look, f'{info["n"]} {info["title"]}' if info["n"] else info["title"], None, max_lines=3)
    y += 40
    d.line((mid - 60, y, mid + 60, y), fill=look["accent"], width=3)
    y += 34
    for i, line in enumerate(info["lines"][:3]):
        tag(f"line{i}")
        d.ellipse((x0, y - 2, x0 + 52, y + 50), outline=look["accent"], width=3)
        d.text((x0 + 26, y + 24), str(i + 1), font=font("display", 32, 700), fill=look["accent"], anchor="mm")
        f, lines, size = fit(d, line, "display", 600, x1 - x0 - 76, 3, 34, 24)
        y = text_block(d, lines, f, size, x0 + 76, y + 2, look["body"], 1.32, anchor="la") + 26
    # a round family photo and "+ n more"
    cy = y + 6 + 92                 # the round photo (184 px with its ring) right below the last line
    cx = x0 + 100
    rp = round_photo(info["photos"][0], 168)
    shadowed(im, rp, cx, cy, blur=10, alpha=110, drop=8)
    more = info["n"] - 3 if info["n"] > 3 else 0
    d = Draw(im)
    tag("more")
    if more:
        d.text((cx + 115, cy - 22), f"+ {more} more", font=font("display", 40, 700), fill=look["title"], anchor="lm")
        d.text((cx + 115, cy + 24), "Copy one or make it a card", font=font("ui", 24, 500), fill=look["soft"], anchor="lm")
    footer(d, look, season)
    return im


def lay_collage(info, look, season):
    im = base(look)
    d = Draw(im)
    greeting(d, look)
    x0, y0, x1, y1 = look["box"]
    y = heading(d, look, info["title"], info["sub"], max_lines=2)
    top = y + 40
    bottom = (1050 if look["corner"] else y1) - 10
    h_room = bottom - top
    w_big = min(340, int(h_room / 1.42))
    mid = (x0 + x1) / 2
    a, b, c = info["photos"]
    pa, pb, pc = print_photo(a, int(w_big * .86)), print_photo(b, int(w_big * .86)), print_photo(c, w_big)
    # the side prints as far out as the safe box allows (turned by ~8°: width ≈ .99 w + .14 h)
    spread = min(w_big * .62, (x1 - x0) / 2 - (pa.width * .99 + pa.height * .14) / 2 - 4)
    shadowed(im, pa, mid - spread, top + pa.height / 2 + 34, rot=8)
    shadowed(im, pb, mid + spread, top + pb.height / 2 + 6, rot=-7)
    shadowed(im, pc, mid, top + pc.height / 2 + 22, rot=-2)
    s = seal(look, 120)
    if s:
        im.paste(s, (int(mid + w_big / 2 - 70), int(top - 20)), s)
        REG.append(("deco", (int(mid + w_big / 2 - 70), int(top - 20), int(mid + w_big / 2 - 70) + s.width, int(top - 20) + s.height), "seal"))
    footer(Draw(im), look, season)
    return im


def lay_card(info, look, season):
    im = base(look)
    d = Draw(im)
    greeting(d, look)
    x0, y0, x1, y1 = look["box"]
    y = heading(d, look, info["title"], info["sub"], max_lines=2)
    top = y + 44
    bottom = (1040 if look["corner"] else y1 - 10)
    pw = min(330, int((bottom - top) / 1.42))
    pr = print_photo(info["photos"][0], pw)
    shadowed(im, pr, x0 + pw / 2 + 6, top + pr.height / 2 + 10, rot=4)
    s = seal(look, 110)
    if s:
        sx, sy = int(x0 - 34), int(top - 34)   # on the print's top-left corner, clear of the quote column
        im.paste(s, (sx, sy), s)
        REG.append(("deco", (sx, sy, sx + s.width, sy + s.height), "seal"))
    d = Draw(im)
    qx0 = x0 + pw + 46
    tag("quote")
    f, lines, size = fit(d, f"“{info['sample']['text']}”", "display", 600, x1 - qx0, 9, 40, 24)
    total = len(lines) * size * 1.36 + (50 if info["sample"].get("ref") else 0)
    qy = top + max(0, (min(bottom - top, pr.height + 20) - total) / 2)
    qy = text_block(d, lines, f, size, qx0, qy, look["body"], 1.36, anchor="la")
    if info["sample"].get("ref"):
        d.text((qx0, qy + 14), info["sample"]["ref"], font=font("ui", 26, 600), fill=look["accent"], anchor="la")
    footer(d, look, season)
    return im


def _hit(a, b, pad=2):
    return a[0] < b[2] - pad and b[0] < a[2] - pad and a[1] < b[3] - pad and b[1] < a[3] - pad


def check(layout, look):
    """Problems with the pin just drawn (REG), as short strings; [] = clean."""
    out = []
    texts = [r for r in REG if r[0] == "text"]
    solid = [r for r in REG if r[0] in ("pic", "deco")]
    for k, b, t in REG:
        if b[0] < 4 or b[1] < 4 or b[2] > W - 4 or b[3] > H - 4:
            out.append(f"{t} leaves the pin {b}")
    if layout == "phone":
        x0, y0, x1, y1 = PHONE["screen"]
        for k, b, t in REG:
            if t.startswith("scr") and not (b[0] >= x0 + 6 and b[1] >= y0 and b[2] <= x1 - 6 and b[3] <= y1 - 6):
                out.append(f"{t} leaves the phone screen {b}")
    else:
        bx = look["box"]
        for k, b, t in REG:
            if k != "deco" and t not in ("greet", "foot") and not (b[0] >= bx[0] - 12 and b[1] >= bx[1] - 12 and b[2] <= bx[2] + 12 and b[3] <= bx[3] + 12):
                out.append(f"{t} outside the safe box {b}")
        for k, b, t in REG:
            for z in look["avoid"]:
                if k != "deco" and _hit(b, z):
                    out.append(f"{t} on the art (bow/pine) {b}")
    for k, b, t in texts:
        for k2, b2, t2 in solid:
            if _hit(b, b2) and not (t.startswith("scr") and t2 == "scr-button" and t == "scr-button-label"):
                out.append(f"{t} overlaps a {k2} {b}")
    for i, (k, b, t) in enumerate(texts):
        for k2, b2, t2 in texts[i + 1:]:
            if t != t2 and _hit(b, b2, 1):
                out.append(f"{t} overlaps {t2}")
    return sorted(set(out))


def render(layout, info, season):
    look = LOOK["newyear" if season == "newyear" else "christmas"]
    if layout == "phone":
        return lay_phone(info, look)
    return {"list": lay_list, "collage": lay_collage, "card": lay_card}[layout](info, look, season)


# ── page data → what the layouts need ──
def short_lines(page, verses, k=3, max_len=78):
    """The page's shortest few lines (card text), in page order."""
    out = []
    for it in page.get("items", []):
        if isinstance(it, dict) and "h" in it:
            continue
        if page.get("kind") == "verses":
            ref = it["ref"] if isinstance(it, dict) else it
            v = verses[ref]
            t = (v[1] if isinstance(v, list) else v)
        elif isinstance(it, dict):
            t = it.get("t", "")
        else:
            t = it
        out.append(t)
    picks = [t for t in out if len(t) <= max_len] or sorted(out, key=len)
    if len(picks) < k:
        picks += [t for t in sorted(out, key=len) if t not in picks]
    return picks[:k]


def page_info(page, verses):
    pin = page["pin"]
    season = page.get("season") or "christmas"
    count = sum(1 for it in page.get("items", []) if not (isinstance(it, dict) and "h" in it))
    seed = zlib.crc32(page["path"].encode())
    photos = [(seed + k * 2) % 6 + 1 for k in range(3)]
    if "sample" in pin:
        sample = pin["sample"]
    elif page.get("items"):
        first = pin.get("sample_ref") or next(it for it in page["items"] if not (isinstance(it, dict) and "h" in it))
        if page.get("kind") == "verses":
            ref = first["ref"] if isinstance(first, dict) else first
            v = verses[ref]
            sample = {"text": v[1] if isinstance(v, list) else v, "ref": f"{ref} (KJV)"}
        else:
            sample = {"text": first} if isinstance(first, str) else {"text": first.get("t", ""), "ref": first.get("by", "").split(",")[0]}
    else:
        sample = {"text": "Merry Christmas! May your home be warm, your table full and your heart light this season."}
    lines = short_lines(page, verses) if page.get("items") else []
    return dict(title=pin["title"], sub=pin["sub"].replace("{n}", str(count)), n=count, photos=photos, sample=sample,
                short=min([sample["text"]] + lines, key=len) if lines else sample["text"], lines=lines,
                image=pin.get("image"), greet="Happy New Year" if season == "newyear" else "Merry Christmas"), season


def layouts_for(i, page, info, season):
    if page["pin"].get("layouts"):
        return tuple(page["pin"]["layouts"][:2])
    if info["image"]:
        return ("phone", "collage")
    a, b = PAIRS[i % len(PAIRS)]
    if not info["lines"]:
        a, b = [x if x != "list" else "collage" for x in (a, b)]
    if season == "newyear":   # the phone scene is a Christmas still life
        a, b = [x if x != "phone" else "card" for x in (a, b)]
    if a == b:
        b = "card" if a != "card" else "collage"
    return a, b


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.path.insert(0, HERE)
    import importlib.util
    spec = importlib.util.spec_from_file_location("seo_pages", os.path.join(HERE, "seo_pages.py"))
    sp = importlib.util.module_from_spec(spec); spec.loader.exec_module(sp)
    os.makedirs(OUT, exist_ok=True)
    verses = {k: v for k, v in json.load(open(os.path.join(XMAS, "data", "verses.json"), encoding="utf-8")).items() if not k.startswith("_")}
    only = set(sys.argv[1:])
    n = failed = 0
    pages = [p for p in sp.load_pages() if "pin" in p]
    for i, page in enumerate(pages):
        if only and page["path"] not in only:
            continue
        info, season = page_info(page, verses)
        for k, layout in enumerate(layouts_for(i, page, info, season)):
            out = os.path.join(OUT, sp.og_file(page) + ("-2" if k else "") + ".jpg")
            look = LOOK["newyear" if season == "newyear" else "christmas"]
            first = None
            for shrink in (1.0, .92, .85, .78, .72):   # auto-fit: smaller type until the check passes
                SHRINK[0] = shrink; REG.clear(); TAG[0] = "body"; OFF[:] = [0, 0]
                im = render(layout, info, season)
                probs = check(layout, look)
                first = first if first is not None else probs
                if not probs:
                    break
            im.convert("RGB").save(out, "JPEG", quality=84, optimize=True, progressive=True)
            note = "" if shrink == 1.0 else f" type {int(shrink * 100)} % (at 100 %: {'; '.join(first)[:160]})"
            print(f"  pin: {os.path.relpath(out, XMAS)} [{layout}]{note} ({os.path.getsize(out) // 1024} KB)"
                  + ("" if not probs else "  CHECK FAILED: " + "; ".join(probs)))
            failed += bool(probs)
            n += 1
    print(f"{n} pin image(s), {failed} failed the check")
    return failed


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
