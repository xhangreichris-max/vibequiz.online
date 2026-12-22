"""The Christmas Eve Express share image: public/og/express.jpg (1200×630), a golden ticket over the viaduct painting.
No names (one image for every card link and for the maker).

  python -I xmas/tools/make_express_og.py
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

XMAS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(XMAS, "_ref", "express", "src", "viaduct.png")
OUT = os.path.join(XMAS, "public", "og", "express.jpg")
FONTS = os.path.join(XMAS, "public", "fonts")
W, H = 1200, 630


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def tracked(d, xy, text, f, fill, track=0.0, anchor="l"):
    """Text with letter spacing (track × size); anchor l = left, m = centred on x."""
    x, y = xy
    widths = [d.textlength(c, font=f) for c in text]
    total = sum(widths) + track * f.size * (len(text) - 1)
    if anchor == "m":
        x -= total / 2
    for c, w in zip(text, widths):
        d.text((x, y), c, font=f, fill=fill)
        x += w + track * f.size


def main():
    bg = Image.open(SRC).convert("RGB")
    s = max(W / bg.width, H / bg.height)
    bg = bg.resize((round(bg.width * s), round(bg.height * s)), Image.LANCZOS)
    bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2, (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
    bg = ImageEnhance.Brightness(bg).enhance(0.62)
    vig = Image.new("L", (W, H), 0)
    ImageDraw.Draw(vig).ellipse((-260, -200, W + 260, H + 200), fill=255)
    bg = Image.composite(bg, Image.new("RGB", (W, H), (3, 4, 9)), vig.filter(ImageFilter.GaussianBlur(120)))

    # the ticket, drawn flat at 2× then rotated
    tw, th = 1520, 700
    t = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    grad = Image.new("RGB", (tw, th))
    gd = ImageDraw.Draw(grad)
    for x in range(tw):   # diagonal-ish gold: light, deep, light
        k = x / tw
        a = abs(k - 0.5) * 2
        c = tuple(round(v0 + (v1 - v0) * a) for v0, v1 in zip((214, 162, 59), (246, 221, 146)))
        gd.line([(x, 0), (x, th)], fill=c)
    mask = Image.new("L", (tw, th), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, tw - 1, th - 1), radius=40, fill=255)
    nx = round(tw * 0.74)
    for cy in (0, th):
        md.ellipse((nx - 44, cy - 44, nx + 44, cy + 44), fill=0)
    t.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(t)
    ink = (59, 33, 5)
    for y in range(70, th - 70, 34):   # the stub's dashed line
        d.line([(nx, y), (nx, y + 18)], fill=(59, 33, 5, 120), width=5)
    d.rounded_rectangle((26, 26, tw - 27, th - 27), radius=28, outline=(59, 33, 5, 90), width=4)
    tracked(d, (90, 92), "THE CHRISTMAS EVE EXPRESS", font("cinzel-latin.woff2", 46), ink, 0.2)
    d.text((88, 168), "First Class", font=font("cinzel-latin.woff2", 120), fill=ink)
    lab, val = font("cinzel-latin.woff2", 36), font("cormorant-garamond-latin.woff2", 64)
    rows = [("PASSENGER", "you"), ("SEAT", "next to me"), ("TO", "somewhere special")]
    for i, (k, v) in enumerate(rows):
        y = 360 + i * 92
        tracked(d, (92, y + 18), k, lab, (59, 33, 5, 190), 0.16)
        d.text((430, y), v, font=val, fill=ink)
    sx = nx + (tw - nx) / 2
    d.ellipse((sx - 92, 210, sx + 92, 394), outline=ink, width=6)
    tracked(d, (sx, 282), "ADMIT", font("cinzel-latin.woff2", 34), ink, 0.12, anchor="m")
    tracked(d, (sx, 322), "ONE", font("cinzel-latin.woff2", 34), ink, 0.12, anchor="m")
    tracked(d, (sx, 470), "PLATFORM", font("cinzel-latin.woff2", 30), ink, 0.14, anchor="m")
    d.text((sx, 560), "25", font=font("cinzel-latin.woff2", 96), fill=ink, anchor="mm")

    t = t.resize((tw // 2, th // 2), Image.LANCZOS).rotate(4, resample=Image.BICUBIC, expand=True)
    pad = 120   # room around the ticket, so the blurred glow and shadow fade out instead of stopping at a hard edge
    big = Image.new("RGBA", (t.width + 2 * pad, t.height + 2 * pad), (0, 0, 0, 0))
    big.alpha_composite(t, (pad, pad))
    t = big
    shadow = Image.new("RGBA", t.size, (0, 0, 0, 0))
    shadow.putalpha(t.getchannel("A").point(lambda a: int(a * 0.75)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(22))
    glow = Image.new("RGBA", t.size, (233, 196, 106, 0))
    glow.putalpha(t.getchannel("A").point(lambda a: int(a * 0.35)).filter(ImageFilter.GaussianBlur(40)))
    out = bg.convert("RGBA")
    x, y = (W - t.width) // 2, (H - t.height) // 2 - 6   # may be negative: the padding hangs off the edges
    for layer, dx, dy in ((glow, 0, 0), (shadow, 8, 22), (t, 0, 0)):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        lay.paste(layer, (x + dx, y + dy), layer)
        out = Image.alpha_composite(out, lay)
    out.convert("RGB").save(OUT, quality=84, optimize=True, progressive=True)
    print(f"  wrote {OUT} ({os.path.getsize(OUT) // 1024} KB)")


if __name__ == "__main__":
    main()
