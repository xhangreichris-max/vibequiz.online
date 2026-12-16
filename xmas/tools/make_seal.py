"""The New Year wax seal: deco-wax-seal (gold wax, tree) with the tree replaced by an embossed five-point star.

  python -I xmas/tools/make_seal.py   → xmas/_ref/assets/deco-seal-star.png (then build.py converts it like any slot)

The rim, the wax texture and the light stay the original's; only the inner disc is refilled (a smooth version of the
gold around the tree, with the original's fine texture laid back on) and a star is pressed in with a light top-left
edge and a dark bottom-right edge, like the tree.
"""

import math
import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(os.path.dirname(HERE), "_ref", "assets")
CX, CY, R = 656, 600, 372          # the seal's flat inner disc in deco-wax-seal.png (1312 px wide)


def star(cx, cy, r_out, r_in, rot=-math.pi / 2):
    pts = []
    for i in range(10):
        r = r_out if i % 2 == 0 else r_in
        a = rot + i * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def main():
    src = Image.open(os.path.join(ASSETS, "deco-wax-seal.png")).convert("RGBA")
    rgb, alpha = src.convert("RGB"), src.getchannel("A")
    W, H = src.size

    disc = Image.new("L", (W, H), 0)
    ImageDraw.Draw(disc).ellipse((CX - R, CY - R, CX + R, CY + R), fill=255)
    disc = disc.filter(ImageFilter.GaussianBlur(6))

    # 1. refill the disc: the light of the clean gold near the rim (a smooth fit in x, y), plus fresh fine grain, so
    #    nothing of the tree is left
    import random
    px = rgb.load()
    rows, vals = [], []
    for k in range(720):
        a = 2 * math.pi * k / 720
        if abs(math.degrees(a) - 90) < 22:      # skip the trunk (straight below the centre)
            continue
        for f in (.88, .93):
            x, y = int(CX + R * f * math.cos(a)), int(CY + R * f * math.sin(a))
            u, v = (x - CX) / R, (y - CY) / R
            rows.append((1, u, v, u * u, v * v, u * v)); vals.append(px[x, y])
    coef = []
    for ch in range(3):   # least squares by the normal equations (6×6)
        n = 6
        A = [[sum(r[i] * r[j] for r in rows) for j in range(n)] for i in range(n)]
        bvec = [sum(r[i] * c[ch] for r, c in zip(rows, vals)) for i in range(n)]
        for i in range(n):
            piv = A[i][i]
            for j in range(i + 1, n):
                fct = A[j][i] / piv
                A[j] = [aj - fct * ai for aj, ai in zip(A[j], A[i])]; bvec[j] -= fct * bvec[i]
        xs = [0] * n
        for i in reversed(range(n)):
            xs[i] = (bvec[i] - sum(A[i][j] * xs[j] for j in range(i + 1, n))) / A[i][i]
        coef.append(xs)
    fill = Image.new("RGB", (W, H))
    fp = fill.load()
    rnd = random.Random(7)
    for y in range(CY - R - 8, CY + R + 8):
        for x in range(CX - R - 8, CX + R + 8):
            u, v = (x - CX) / R, (y - CY) / R
            t = (1, u, v, u * u, v * v, u * v)
            nz = rnd.gauss(0, 5)
            fp[x, y] = tuple(max(0, min(255, int(sum(c * q for c, q in zip(coef[ch], t)) + nz))) for ch in range(3))
    fill = fill.filter(ImageFilter.GaussianBlur(.8))
    out = Image.composite(fill, rgb, disc)

    # 2. the star, pressed in: highlight up-left, shadow down-right, a slightly brighter face
    pts = star(CX, CY + 8, R * .64, R * .27)
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    m = m.filter(ImageFilter.GaussianBlur(2))
    light = ImageChops.subtract(m, ImageChops.offset(m, 11, 11)).filter(ImageFilter.GaussianBlur(4))
    dark = ImageChops.subtract(ImageChops.offset(m, 14, 14), m).filter(ImageFilter.GaussianBlur(5))
    face = Image.eval(out, lambda v: min(255, int(v * 1.14 + 10)))
    out = Image.composite(face, out, m)
    out = Image.composite(Image.new("RGB", (W, H), (255, 236, 170)), out, light.point(lambda v: min(255, int(v * 1.0))))
    out = Image.composite(Image.new("RGB", (W, H), (92, 58, 10)), out, dark.point(lambda v: min(255, int(v * 1.0))))
    # a small ring of dots around the star (New Year sparkle), pressed in the same way
    ring = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(ring)
    for i in range(20):
        a = i * math.pi / 10
        x, y = CX + R * .84 * math.cos(a), CY + 8 + R * .84 * math.sin(a)
        d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=255)
    rl = ImageChops.subtract(ImageChops.offset(ring, -4, -4), ring).filter(ImageFilter.GaussianBlur(2))
    rd = ImageChops.subtract(ImageChops.offset(ring, 5, 5), ring).filter(ImageFilter.GaussianBlur(3))
    out = Image.composite(Image.new("RGB", (W, H), (255, 236, 170)), out, rl.point(lambda v: int(v * .7)))
    out = Image.composite(Image.new("RGB", (W, H), (92, 58, 10)), out, rd.point(lambda v: int(v * .8)))

    res = out.convert("RGBA")
    res.putalpha(alpha)
    dst = os.path.join(ASSETS, "deco-seal-star.png")
    res.save(dst)
    print("wrote", dst)


if __name__ == "__main__":
    main()
