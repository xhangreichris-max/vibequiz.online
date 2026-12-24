"""The Family Express share image: public/og/family.jpg (1200×630), the empty gold frame on the platform, with the title.
Generic: no people, no names (one image for the maker and every ride link).

  python -I xmas/tools/make_family_og.py
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

XMAS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(XMAS, "public", "art", "family", "portrait.webp")
OUT = os.path.join(XMAS, "public", "og", "family.jpg")
FONTS = os.path.join(XMAS, "public", "fonts")
W, H = 1200, 630
GOLD, GOLD_HI = (233, 196, 106), (251, 231, 181)


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def tracked(d, xy, text, f, fill, track=0.0):
    """Centred text with letter spacing (track × size)."""
    x, y = xy
    widths = [d.textlength(c, font=f) for c in text]
    x -= (sum(widths) + track * f.size * (len(text) - 1)) / 2
    for c, w in zip(text, widths):
        d.text((x, y), c, font=f, fill=fill)
        x += w + track * f.size


def main():
    src = Image.open(SRC).convert("RGB")
    # the ground: the platform, blurred and dark
    s = W / src.width
    bg = src.resize((W, round(src.height * s)), Image.LANCZOS)
    top = round(bg.height * 0.42) - H // 2
    bg = bg.crop((0, top, W, top + H)).filter(ImageFilter.GaussianBlur(26))
    bg = ImageEnhance.Brightness(bg).enhance(0.42)
    # the frame on its easel, sharp, on the left
    crop = src.crop((40, 190, 880, 1560))
    ph = H + 40
    crop = crop.resize((round(crop.width * ph / crop.height), ph), Image.LANCZOS)
    mask = Image.new("L", crop.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((30, -40, crop.width - 30, crop.height + 40), radius=60, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(26))
    out = bg.copy()
    out.paste(crop, (40, -20), mask)

    d = ImageDraw.Draw(out, "RGBA")
    cx = 40 + crop.width + (W - 40 - crop.width) // 2
    tracked(d, (cx, 150), "FAMILY EXPRESS", font("cinzel-latin.woff2", 30), GOLD, 0.34)
    d.text((cx, 262), "First Class", font=font("cinzel-latin.woff2", 78), fill=(243, 220, 160), anchor="mm")
    d.text((cx, 360), "for the Family", font=font("great-vibes-latin.woff2", 96), fill=GOLD_HI, anchor="mm")
    d.line([(cx - 120, 438), (cx + 120, 438)], fill=GOLD + (150,), width=2)
    sub = font("cormorant-garamond-italic-latin.woff2", 34)
    d.text((cx, 484), "A Christmas train ride", font=sub, fill=(246, 236, 214), anchor="mm")
    d.text((cx, 524), "for your whole family", font=sub, fill=(246, 236, 214), anchor="mm")
    out.save(OUT, quality=84, optimize=True, progressive=True)
    print(f"  wrote {OUT} ({os.path.getsize(OUT) // 1024} KB)")


if __name__ == "__main__":
    main()
