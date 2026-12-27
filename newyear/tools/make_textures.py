"""NOTE 27 Dec: festive-loom.png and loom-card.png are now made by make_loom_boards.py from our own fabrics (loom-src/);
this tool now writes only plain-dark.png (weave() and loom_card() are kept for reference).
make_textures.py: the two New Year designs that are not card art, painted from scratch (numpy + Pillow, no source image):
  _src/plain-dark.png    black velvet folds with one fine gold cord (no pine, no baubles, no year)
  _src/festive-loom.png  "Festive Loom": an original handwoven pattern (burgundy, emerald, black, gold, ivory). The bands
                         are plain geometry made up for this site: stepped diamonds, chevrons, checks and dashes. It does
                         not copy any community's cloth.
  _src/loom-card.png     the same cloth, square, with an ivory paper card on it (vision board word cards)
Then run make_wallpapers.mjs.   python newyear/tools/make_textures.py
"""
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_src")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(2027)
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def smooth(a, r):
    """Gaussian blur (radius r px) by FFT, edges mirrored"""
    p = int(min(3 * r + 2, min(a.shape) - 1)); z = np.pad(a, p, mode="reflect")
    fy, fx = np.fft.fftfreq(z.shape[0])[:, None], np.fft.rfftfreq(z.shape[1])[None, :]
    out = np.fft.irfft2(np.fft.rfft2(z) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), s=z.shape)
    return out[p:-p, p:-p]


def save(rgb, name):
    d = (rng.random(rgb.shape[:2])[..., None] - 0.5) / 255 * 1.6                 # dither: no banding in the darks
    Image.fromarray((np.clip(rgb + d, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name))


def velvet(W=1080, H=1920):
    y, x = np.mgrid[0:H, 0:W].astype(float); u, v = x / W, y / W
    n = lambda r, a: a * (lambda z: (z - z.mean()) / z.std())(smooth(rng.random((H, W)), r))
    # folds that hang from the upper right and gather in the lower part; the top third stays calm for the clock
    warp = n(170, 0.05) + n(90, 0.012)
    t = u * 0.86 + v * 0.42 + warp + 0.10 * np.sin(v * 2.3 + 0.6)
    amp = 0.25 + 0.75 / (1 + np.exp(-(v - 0.82) * 6))
    h = amp * (0.62 * np.sin(t * 9.5) + 0.26 * np.sin(t * 17.3 + 1.1 + 2 * warp * 6) + 0.10 * np.sin(t * 31 + 0.4))
    h = smooth(h, 5) * 95
    gy, gx = np.gradient(h); nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); nx, ny = -gx * nz, -gy * nz
    L = np.array([-0.55, -0.62, 0.56]); L /= np.linalg.norm(L)
    dif = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    rim = (1 - nz) ** 1.4                                                        # velvet is brightest where it turns away
    side = np.clip(nx * L[0] + ny * L[1], 0, 1)
    glow = np.exp(-(((u - 0.16) / 0.75) ** 2 + ((v - 0.15) / 0.95) ** 2))
    pile = n(0.7, 0.05) + n(2.2, 0.05)
    lum = 0.022 + 0.075 * dif ** 2 + 0.52 * rim * (0.25 + side) + 0.036 * glow
    lum *= 1 + pile
    rgb = lum[..., None] * np.array([1.06, 0.98, 0.92])
    # one fine gold cord lying along a fold, low on the screen
    xs = np.linspace(-40, W + 40, 2600); s = xs / W
    ys = H * (0.845 - 0.115 * s + 0.030 * np.sin(s * 5.2 + 0.5) + 0.010 * np.sin(s * 11 + 1))
    S = 3; cord = Image.new("L", (W * S, H * S)); d = ImageDraw.Draw(cord); shade = Image.new("L", (W, H)); ds = ImageDraw.Draw(shade)
    d.line([(a * S, b * S) for a, b in zip(xs, ys)], fill=255, width=int(6.5 * S), joint="curve")
    ds.line([(a + 4, b + 9) for a, b in zip(xs, ys)], fill=255, width=12)
    m = np.asarray(cord.resize((W, H), 1), float) / 255; sh = np.asarray(shade.filter(ImageFilter.GaussianBlur(7)), float) / 255
    yc = np.interp(np.arange(W), xs, ys)[None, :]; sl = np.interp(np.arange(W), xs, np.gradient(ys, xs))[None, :]
    k = np.clip((y - yc) / np.sqrt(1 + sl ** 2) / 3.6, -1, 1)
    twist = 0.5 + 0.5 * np.sin((x * 0.9 + (y - yc) * 1.5) * 0.62)
    body = np.sqrt(1 - k ** 2) * (0.62 + 0.38 * twist); spec = np.clip(1 - np.abs(k + 0.35) * 2.2, 0, 1) ** 2 * twist
    along = 0.55 + 0.45 * np.exp(-(((u - 0.30) / 0.36) ** 2)) + 0.10 * np.sin(u * 9)
    gold = body[..., None] * hexc("#c9a24a") * 0.95 * along[..., None] + spec[..., None] * hexc("#fff3cf") * 0.75 * along[..., None]
    rgb = rgb * (1 - 0.75 * sh[..., None]); rgb = rgb * (1 - m[..., None]) + gold * m[..., None]
    halo = smooth(m, 26); rgb += (halo / halo.max() * 0.022 * along)[..., None] * hexc("#e7c983")
    return rgb


PAL = {"K": "#15110f", "B": "#6a1429", "D": "#480c1b", "E": "#0f4f39", "G": "#cba24b", "I": "#efe2c8", "F": "#0a3526"}


def pattern(cols, rows, calm=0.34):
    """the design grid (one char per crossing), built from bands; the calm top is burgundy with thin pinstripes"""
    g = np.full((rows, cols), "B"); cx = cols // 2; c = np.arange(cols)
    tri = lambda p: np.abs((c - cx + p // 2) % p - p // 2)                       # 0 at the centre of each repeat
    def solid(r, n, k): g[r:r + n] = k; return r + n
    def stripes(r, s):
        for k, n in s: r = solid(r, n, k)
        return r
    def diamonds(r, p, bg, a, b, core):                                        # stepped diamonds, three nested colours
        n = p // 2 * 2 - 1; t = tri(p) // 2 * 2
        for i in range(n):
            e = abs(i - n // 2) // 2 * 2; q = t + e; row = np.full(cols, bg)
            row[q <= p // 2 - 3] = a; row[q <= p // 2 - 7] = bg; row[q <= p // 2 - 9] = b; row[q <= 2] = core; g[r + i] = row
        return r + n
    def chevron(r, p, n, ks, w=4):
        t = tri(p)
        for i in range(n): g[r + i] = np.array(ks)[((t + i) // w) % len(ks)]
        return r + n
    def checks(r, a, b, w=3, n=6):
        for i in range(n): g[r + i] = np.where(((c - cx) // w + i // w) % 2 == 0, a, b)
        return r + n
    def dashes(r, bg, k, p=8, w=4, n=2):
        r = solid(r, 2, bg)
        for i in range(n): g[r + i] = np.where((c - cx + w // 2) % p < w, k, bg)
        return solid(r + n, 2, bg)
    def peaks(r, p, bg, k, tip):                                               # a row of stepped triangles
        n = p // 2; t = tri(p) // 2 * 2
        for i in range(n):
            e = i // 2 * 2; row = np.full(cols, bg); row[t <= e] = k
            if i < 6: row[t <= e] = tip
            g[r + i] = row
        return r + n
    top = int(rows * calm)
    for r in range(26, top - 16, 34): g[r:r + 1] = "D"; g[r + 3:r + 4] = "G"; g[r + 6:r + 7] = "D"
    r = top
    seq = [
        lambda r: stripes(r, [("D", 4), ("G", 2), ("K", 5), ("G", 1), ("K", 3)]),
        lambda r: peaks(r, 24, "K", "E", "G"),
        lambda r: stripes(r, [("E", 3), ("G", 2), ("E", 4)]),
        lambda r: dashes(r, "E", "I"),
        lambda r: stripes(r, [("E", 3), ("G", 1), ("K", 4)]),
        lambda r: diamonds(r, 40, "K", "G", "B", "I"),
        lambda r: stripes(r, [("K", 4), ("G", 1), ("B", 5)]),
        lambda r: checks(r, "I", "B", 3, 6),
        lambda r: stripes(r, [("B", 5), ("G", 2), ("D", 3)]),
        lambda r: chevron(r, 32, 26, ["D", "E", "G", "E"], 4),
        lambda r: stripes(r, [("D", 3), ("G", 2), ("K", 4)]),
        lambda r: dashes(r, "K", "G", 10, 6),
        lambda r: stripes(r, [("K", 3), ("I", 1), ("E", 5)]),
        lambda r: diamonds(r, 28, "E", "I", "G", "B"),
        lambda r: stripes(r, [("E", 5), ("I", 1), ("K", 4), ("G", 2), ("D", 6)]),
    ]
    i = 0
    while r < rows - 60 and i < 60: r = seq[i % len(seq)](r); i += 1
    return g


def weave(W, H, tw=5, th=4, calm=0.34):
    """tw×th px per crossing: thick coloured weft over a dark warp, every thread with its own shade and slight wander"""
    cols, rows = W // tw + 4, H // th + 70
    g = pattern(cols | 1, rows, calm)[:H // th + 2]
    rows, cols = g.shape; S = 2
    lut = {k: hexc(v) for k, v in PAL.items()}
    col = np.zeros((rows, cols, 3))
    for k, v in lut.items(): col[g == k] = v
    col *= (1 + rng.normal(0, 0.045, (rows, 1, 1))) * (1 + rng.normal(0, 0.05, (rows, cols, 1)))    # dye lots, hand-spun yarn
    h, w = H * S, W * S; y, x = np.mgrid[0:h, 0:w].astype(float); x /= S; y /= S
    wob = smooth(rng.random((H // 4 + 1, W // 4 + 1)), 9); wob = (wob - wob.mean()) / wob.std()
    wob = np.asarray(Image.fromarray(wob.astype(np.float32)).resize((w, h), 3), float)
    x2, y2 = x + wob * 0.5 + 1.5 * tw - (W / tw % 2) * 0, y + wob[:, ::-1] * 0.7
    ci = np.clip((x2 // tw).astype(int), 0, cols - 1); ri = np.clip((y2 // th).astype(int), 0, rows - 1)
    fx, fy = (x2 % tw) / tw - 0.5, (y2 % th) / th - 0.5
    over = (ci + ri) % 2 == 0
    round_ = np.sqrt(np.clip(1 - (fy * 1.85) ** 2, 0, 1)); hump = np.cos(fx * np.pi) ** 0.6 * 0.5 + 0.5
    lit = np.where(over, 0.42 + 0.70 * round_ * hump, 0.30 + 0.56 * round_ * (1.05 - 0.45 * hump))
    lit += np.where(over, 1, 0.5) * 0.16 * np.clip(-fy * 2, 0, 1) * round_                         # light from above
    ply = 0.94 + 0.06 * np.sin((x2 * 1.0 + y2 * 2.2) * 2.1)
    rgb = col[ri, ci] * (lit * ply)[..., None]
    gl = (g[ri, ci] == "G") & over; rgb[gl] += (0.20 * (round_[gl] * hump[gl]) ** 3)[:, None] * hexc("#fff1c4")
    fz = rng.random((h, w)); rgb *= (0.95 + 0.10 * fz)[..., None]
    im = Image.fromarray((np.clip(rgb * 1.22, 0, 1) * 255).astype(np.uint8)).resize((W, H), 1)
    a = np.asarray(im, float) / 255
    yy, xx = np.mgrid[0:H, 0:W]; fold = 1 + 0.07 * np.sin(xx / W * 4.2 + yy / H * 2.4 + 0.6) - 0.16 * (((xx / W - 0.45) ** 2) + 0.35 * ((yy / H - 0.45) ** 2))
    return a * fold[..., None]


def loom_card(W=1080):
    a = weave(W, W, 5, 4, calm=0.0)
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); S = 2
    box = (150, 250, W - 150, W - 250)
    sh = Image.new("L", (W, W)); ImageDraw.Draw(sh).rectangle((box[0] + 2, box[1] + 14, box[2] + 2, box[3] + 18), fill=200)
    im = Image.composite(Image.new("RGB", (W, W), (8, 5, 4)), im, sh.filter(ImageFilter.GaussianBlur(16)))
    pap = Image.fromarray((np.clip(hexc("#f3ead8") * (1 + (smooth(rng.random((W, W)), 1.2)[..., None] - 0.5) * 0.10), 0, 1) * 255).astype(np.uint8))
    im.paste(pap.crop(box), box[:2])
    d = ImageDraw.Draw(im); d.rectangle((box[0] + 22, box[1] + 22, box[2] - 23, box[3] - 23), outline=(185, 141, 67), width=3); d.rectangle((box[0] + 31, box[1] + 31, box[2] - 32, box[3] - 32), outline=(203, 170, 104), width=1)
    return np.asarray(im, float) / 255


if __name__ == "__main__":
    save(velvet(), "plain-dark.png")
    print("Festive Loom pictures: run make_loom_boards.py")
    print("ok")
