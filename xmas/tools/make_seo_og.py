"""OG images (1200x630 JPEG, <= 80 KB) for the xmas SEO pages + the Pro card link.

Run from xmas/:  python -I tools/make_seo_og.py
Writes public/og/seo/<page>.jpg for the 22 pages in data/pages.json ("og": [kicker, big line]) + public/og/pro.jpg
(the preview of every shared card link /xmas/pro/#p3…).
Look: the page's theme background (centre crop) + its wreath frame with a church painting + the text in the card fonts.
"""

import io
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
XMAS = os.path.dirname(HERE)
PUB = os.path.join(XMAS, "public")
sys.path.insert(0, HERE)
import seo_pages  # noqa: E402  (same OG file names as the pages)

W, H = 1200, 630
MAX_BYTES = 80 * 1024
FONT_CINZEL = os.path.join(PUB, "vendor", "fonts", "cinzel-800-latin.woff2")
FONT_SCRIPT = os.path.join(PUB, "vendor", "fonts", "pinyon-script-latin.woff2")

with open(os.path.join(PUB, "art", "themes", "themes.json"), encoding="utf-8") as f:
    TJ = json.load(f)



def font(path, size):
    return ImageFont.truetype(path, size)


def fit(path, text, max_w, start, min_size=30):
    s = start
    while s > min_size:
        f = font(path, s)
        if f.getbbox(text)[2] - f.getbbox(text)[0] <= max_w:
            return f
        s -= 2
    return font(path, min_size)


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def background(theme):
    bg = Image.open(os.path.join(PUB, "art", "themes", theme, "bg.webp")).convert("RGB")
    s = W / bg.width
    big = bg.resize((W, round(bg.height * s)), Image.LANCZOS)
    top = (big.height - H) // 2
    return big.crop((0, top, W, top + H))


def circle_fill(img, box, src):
    """Paint src (cover) into the circle box=(x,y,d)."""
    x, y, d = box
    s = max(d / src.width, d / src.height)
    r = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
    r = r.crop(((r.width - d) // 2, (r.height - d) // 2, (r.width - d) // 2 + d, (r.height - d) // 2 + d))
    m = Image.new("L", (d, d), 0)
    ImageDraw.Draw(m).ellipse((0, 0, d - 1, d - 1), fill=255)
    img.paste(r, (x, y), m)


def render(theme, kicker, script, big, *, painting=None):
    tj = TJ[theme]
    col = {k: hex2rgb(v) for k, v in tj["colors"].items()}
    img = background(theme)
    # the wreath on the left
    fd = 470
    fx, fy = 70, (H - fd) // 2
    fr = Image.open(os.path.join(PUB, "art", "themes", theme, "frame.webp")).convert("RGBA").resize((fd, fd), Image.LANCZOS)
    fcx, fcy, fdd = tj["frame"]["cx"], tj["frame"]["cy"], tj["frame"]["d"]
    inner = round(fd * fdd * 0.93)
    ix, iy = round(fx + fd * fcx - inner / 2), round(fy + fd * fcy - inner / 2)
    if painting:
        circle_fill(img, (ix, iy, inner), Image.open(os.path.join(PUB, painting)).convert("RGB"))
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh = fr.split()[3].point(lambda a: a * 0.45)
    shadow.paste((0, 0, 0, 255), (fx + 6, fy + 10), sh)
    img = Image.alpha_composite(img.convert("RGBA"), shadow.filter(ImageFilter.GaussianBlur(8)))
    img.alpha_composite(fr, (fx, fy))
    d = ImageDraw.Draw(img)
    # the text on the right
    tx, tw = 595, 465   # clear of the right-hand border art (plaid, snowflakes, oranges)
    cx = tx + tw / 2
    fk = fit(FONT_CINZEL, kicker, tw, 30, 18)
    fs = fit(FONT_SCRIPT, script, tw, 112, 50)
    fb = fit(FONT_CINZEL, big, tw, 92, 34)
    d.text((cx, 170), kicker, font=fk, fill=col["kicker"], anchor="mm")
    d.text((cx, 285), script, font=fs, fill=col["merry"], anchor="mm")
    d.text((cx, 420), big, font=fb, fill=col["name"], anchor="mm")
    d.line((cx - 90, 500, cx + 90, 500), fill=col["gold"], width=3)
    fu = font(FONT_CINZEL, 20)
    d.text((cx, 535), "VIBEQUIZ.ONLINE/XMAS", font=fu, fill=col["kicker"], anchor="mm")
    return img.convert("RGB")


def save(img, path):
    for q in range(86, 30, -4):
        b = io.BytesIO()
        img.save(b, "JPEG", quality=q, optimize=True, progressive=True, subsampling=2)
        if b.tell() <= MAX_BYTES:
            break
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(b.getvalue())
    return b.tell(), q


def main():
    """No arguments: every page. With page paths (e.g. wishes/new-year-2027/): only those pages' images."""
    only = set(sys.argv[1:])
    pages = seo_pages.load_pages()
    with open(os.path.join(PUB, "assets", "art", "manifest.json"), encoding="utf-8") as f:
        churches = [e["file"] for e in json.load(f) if e.get("group") == "hero" and e.get("window") == "church"]
    out = [] if only else [("og/pro.jpg", render("goldnight", "A CHRISTMAS CARD FOR YOU", "Merry Christmas", "Open Me", painting=churches[1 % len(churches)]))]
    for i, p in enumerate(pages):
        if only and p["path"] not in only:
            continue
        kicker, big = p["og"]
        greeting = "Happy New Year" if p.get("season") == "newyear" else "Merry Christmas"
        out.append((f"og/seo/{seo_pages.og_file(p)}.jpg",
                    render(p["preset"]["theme"], kicker, greeting, big, painting=churches[i % len(churches)])))
    worst = 0
    for rel, img in out:
        size, q = save(img, os.path.join(PUB, rel))
        worst = max(worst, size)
        if size > MAX_BYTES:
            print(f"  WARNING {rel}: {size} bytes > {MAX_BYTES}")
    print(f"{len(out)} OG images written, largest {worst // 1024} KB")


if __name__ == "__main__":
    main()
