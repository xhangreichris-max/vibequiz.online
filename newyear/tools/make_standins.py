"""make_standins.py: generated stand-in card art (gradients, gold fairy lights, ornaments, bokeh) so the cards can be
built and tested before Chris's final images arrive. Our own drawings only (no placeholder or downloaded images).

  python -I newyear/tools/make_standins.py      → newyear/tools/standins/*.png, then runs make_card.py on each
The stand-ins are named "Stand-in: …" and get replaced by the final 01-…20- cards.
"""
import math
import os
import random
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "standins")
W, H = 1080, 1920

# id, name, top colour, bottom colour, light colour, accent, relation, style, fx
SETS = [
    ("standin-noir", "Stand-in: Black Gold", (22, 20, 24), (6, 5, 7), (255, 226, 160), (201, 160, 79), "Mom,Dad,Friend,Colleague", "dark,gold", "twinkle,glitter,shimmer,parallax"),
    ("standin-champ", "Stand-in: Champagne", (246, 230, 200), (214, 186, 140), (255, 250, 235), (176, 132, 70), "Mom,Love,Colleague", "light,gold", "twinkle,glitter,bokeh,shimmer"),
    ("standin-burg", "Stand-in: Burgundy", (94, 18, 36), (30, 4, 10), (255, 214, 170), (232, 184, 150), "Love,Sibling,Friend", "dark,rich", "twinkle,bokeh,shimmer,parallax"),
    ("standin-ivory", "Stand-in: Ivory Snow", (250, 246, 238), (222, 210, 196), (255, 255, 255), (176, 124, 90), "Mom,Far", "light,snow", "twinkle,snow,shimmer"),
    ("standin-emerald", "Stand-in: Emerald Frost", (12, 58, 46), (3, 18, 14), (220, 255, 230), (200, 170, 90), "Dad,Sibling,Far", "dark,green", "twinkle,snow,glitter,parallax"),
    ("standin-midnight", "Stand-in: Midnight Stars", (16, 22, 56), (3, 4, 14), (230, 235, 255), (214, 190, 120), "Friend,Love,Far", "dark,stars", "twinkle,glitter,bokeh,shimmer,parallax"),
]


def lerp(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


def make(sid, top, bot, light, accent, seed):
    rnd = random.Random(seed)
    img = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        d.line([(0, y), (W, y)], fill=lerp(top, bot, (y / H) ** 1.2))
    # soft bokeh behind everything
    bok = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bok)
    for _ in range(26):
        x, y, r = rnd.randint(0, W), rnd.randint(0, H), rnd.randint(30, 110)
        bd.ellipse([x - r, y - r, x + r, y + r], fill=light + (rnd.randint(14, 34),))
    img.paste(bok.filter(ImageFilter.GaussianBlur(18)), (0, 0), bok.filter(ImageFilter.GaussianBlur(18)))
    # fairy-light strings: two drooping curves at the top, one at the bottom (the twinkle source)
    lights = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lights)
    for (y0, sag, n) in ((60, 180, 18), (150, 140, 15), (H - 260, -120, 16)):
        pts = [(W * i / 60, y0 + sag * math.sin(math.pi * i / 60)) for i in range(61)]
        ld.line(pts, fill=accent + (150,), width=3)
        for i in range(n):
            t = (i + 0.5) / n
            x, y = W * t, y0 + sag * math.sin(math.pi * t) + 14
            for r, a in ((34, 40), (18, 110), (7, 255)):
                ld.ellipse([x - r, y - r, x + r, y + r], fill=light + (a,))
    img.paste(lights.filter(ImageFilter.GaussianBlur(2)), (0, 0), lights.filter(ImageFilter.GaussianBlur(2)))
    # three hanging ornaments at the bottom corners
    d = ImageDraw.Draw(img)
    for (x, y, r) in ((150, H - 420, 70), (W - 170, H - 470, 82), (W - 330, H - 330, 54)):
        d.line([(x, y - r - 160), (x, y - r)], fill=accent, width=3)
        d.ellipse([x - r, y - r, x + r, y + r], fill=lerp(accent, bot, 0.25), outline=lerp(accent, (255, 255, 255), .4), width=4)
        d.ellipse([x - r * .45, y - r * .6, x - r * .1, y - r * .25], fill=lerp(accent, (255, 255, 255), .8))
    # thin gold frame
    d.rectangle([28, 28, W - 28, H - 28], outline=accent, width=3)
    d.rectangle([44, 44, W - 44, H - 44], outline=lerp(accent, bot, .5), width=1)
    path = os.path.join(OUT, sid + ".png")
    img.save(path)
    return path


def main():
    os.makedirs(OUT, exist_ok=True)
    tool = os.path.join(HERE, "make_card.py")
    for i, (sid, name, top, bot, light, accent, rel, style, fx) in enumerate(SETS):
        p = make(sid, top, bot, light, accent, i + 7)
        subprocess.run([sys.executable, "-I", tool, p, "--id", sid, "--name", name, "--relation", rel, "--style", style, "--fx", fx, "--force"], check=True)


if __name__ == "__main__":
    main()
