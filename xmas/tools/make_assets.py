"""Window Card: build the generated files in xmas/public/ (run after changing paintings or c/index.html).

    cd C:\\Projects\\vibequiz.online\\xmas
    python -I tools/make_assets.py

Makes, for each window:
  public/windows/<id>/thumb.webp   360x450 picker thumbnail
  public/og/<id>.jpg               1200x630 link-preview image from raw-art/og-<id>.png (else og-universal.png), ~q82
  public/c/<id>/index.html         card page = public/c/index.html + its own OG tags + data-window
Also: python -I tools/make_assets.py themes  ->  Pro card themes + envelope (public/art/, themes.json, tools/out/theme-sheet.png)
Needs only Pillow.
"""
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.normpath(os.path.join(HERE, '..', 'public'))
SITE = 'https://vibequiz.online/xmas/'
WINDOWS = ['stable', 'glass', 'stars', 'candle', 'shepherd', 'cottage', 'city']
OG_TITLE = 'Someone sent you a Christmas window ✉️'
OG_DESC = 'Open it when you have a quiet minute. Sound on.'

FONT_SCRIPT = os.path.join(PUB, 'fonts', 'pinyon-script-latin.woff2')
FONT_CAPS = os.path.join(PUB, 'fonts', 'cinzel-latin.woff2')
FONT_UI = next((p for p in [r'C:\Windows\Fonts\segoeui.ttf', r'C:\Windows\Fonts\arial.ttf'] if os.path.exists(p)), None)


def font(path, size):
    try:
        return ImageFont.truetype(path, size) if path else ImageFont.load_default()
    except OSError:
        return ImageFont.load_default()


def cover(img, w, h):
    return ImageOps.fit(img, (w, h), Image.LANCZOS, centering=(0.5, 0.5))


def make_thumb(win, src):
    out = os.path.join(PUB, 'windows', win, 'thumb.webp')
    cover(src, 360, 450).save(out, 'WEBP', quality=72, method=6)
    return os.path.getsize(out)


def night_bg(w, h, seed):
    rad = Image.radial_gradient('L').resize((w * 2, w * 2), Image.BICUBIC)
    rad = rad.crop((w // 2, int(w * 0.75), w // 2 + w, int(w * 0.75) + h))
    bg = ImageOps.colorize(rad, black='#22345f', mid='#0e1834', white='#060a16').convert('RGB')
    d = ImageDraw.Draw(bg)
    rnd = random.Random(seed)
    for _ in range(150):
        x, y, r = rnd.uniform(0, w), rnd.uniform(0, h), rnd.uniform(0.6, 2.0)
        a = rnd.randint(110, 230)
        if 60 < y < 125 and 130 < x < 620:   # keep the title line clean
            continue
        d.ellipse((x - r, y - r, x + r, y + r), fill=(a, a, a))
    return bg


def shadow(layer, blur=18, opacity=150, offset=(0, 14)):
    alpha = layer.split()[3].point(lambda v: opacity if v > 0 else 0)
    sh = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    sh.putalpha(alpha)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    out = Image.new('RGBA', (layer.width + abs(offset[0]), layer.height + abs(offset[1])), (0, 0, 0, 0))
    out.alpha_composite(sh, (max(0, offset[0]), max(0, offset[1])))
    return out


def star(d, cx, cy, r, fill):
    import math
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.42
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=fill)


RAW = os.path.normpath(os.path.join(HERE, '..', 'raw-art'))
# OG art (raw-art/og-<id>.png, else og-universal.png): envelope + charm photos, no text in the image.
# The crop keeps the seal + charm in the middle, so WhatsApp's small square preview shows them too.
OG_CROP = {'cx': 0.45, 'cy': 0.50, 'zoom': 1.15}   # centre (fraction of the source) and zoom vs a plain fit


def og_art_path(win):
    for name in (f'og-{win}.png', 'og-universal.png'):
        p = os.path.join(RAW, name)
        if os.path.exists(p):
            return p
    return None


def crop_og(img, W=1200, H=630, cx=0.45, cy=0.5, zoom=1.15):
    """Crop to W:H around (cx, cy) with a little zoom, staying inside the image, then resize."""
    sw, sh = img.size
    cw = min(sw / zoom, sh * W / H)          # crop width (never taller than the source)
    ch = cw * H / W
    x0 = min(max(0, cx * sw - cw / 2), sw - cw)
    y0 = min(max(0, cy * sh - ch / 2), sh - ch)
    return img.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch))).resize((W, H), Image.LANCZOS)


def save_og(win, rgb):
    out_dir = os.path.join(PUB, 'og'); os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f'{win}.jpg')
    for q in (82, 78, 74, 70):                  # ~q82; WhatsApp previews need < 300 KB
        rgb.save(out, 'JPEG', quality=q, optimize=True, progressive=True)
        if os.path.getsize(out) <= 290_000:
            break
    return os.path.getsize(out), q


def make_og(win, src):
    art = og_art_path(win)
    if art:
        return save_og(win, crop_og(Image.open(art).convert('RGB'), **OG_CROP)) + (os.path.basename(art),)
    return make_og_drawn(win, src) + ('drawn',)


def make_og_drawn(win, src):
    """Fallback when raw-art/ is not on this machine: the old drawn envelope + window design."""
    W, H = 1200, 630
    canvas = night_bg(W, H, seed=win).convert('RGBA')

    # --- window (right) with the lit painting and frosty edges ---
    iw, ih = 360, 450
    pic = cover(src, iw, ih).convert('RGBA')
    frost = Image.radial_gradient('L').resize((iw, ih))           # 0 centre → 255 edge
    frost = frost.point(lambda v: max(0, min(255, int((v - 150) * 1.8))))
    white = Image.new('RGBA', (iw, ih), (232, 240, 250, 0)); white.putalpha(frost)
    pic.alpha_composite(white)
    fw = 18
    frame = Image.new('RGBA', (iw + fw * 2, ih + fw * 2), (74, 46, 26, 255))
    ImageDraw.Draw(frame).rectangle((3, 3, frame.width - 4, frame.height - 4), outline=(46, 28, 16, 255), width=3)
    frame.alpha_composite(pic, (fw, fw))
    fx, fy = 740, (H - frame.height) // 2
    canvas.alpha_composite(shadow(frame, 26, 120, (0, 10)), (fx - 6, fy))
    canvas.alpha_composite(frame, (fx, fy))

    # --- envelope (left), slightly tilted, overlapping the window ---
    ew, eh = 600, 380
    env = Image.new('RGBA', (ew, eh), (0, 0, 0, 0))
    d = ImageDraw.Draw(env)
    d.rounded_rectangle((0, 0, ew - 1, eh - 1), 14, fill=(236, 223, 194, 255))
    rnd = random.Random(win + 'g')
    for _ in range(1600):
        x, y = rnd.randrange(ew), rnd.randrange(eh)
        env.putpixel((x, y), (205, 186, 150, 255))
    d.polygon([(4, 6), (ew - 4, 6), (ew / 2, eh * 0.5)], fill=(219, 201, 163, 255))
    d.line((4, 6, ew / 2, eh * 0.5, ew - 4, 6), fill=(196, 175, 135, 255), width=2)
    # wax seal with a star
    sx, sy, sr = ew / 2, eh * 0.5, 46
    d.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=(142, 27, 22, 255))
    d.ellipse((sx - sr + 8, sy - sr + 6, sx + sr - 14, sy + sr - 16), fill=(170, 40, 32, 255))
    d.ellipse((sx - sr + 10, sy - sr + 10, sx + sr - 10, sy + sr - 10), outline=(240, 190, 170, 120), width=2)
    star(d, sx, sy, 20, (243, 201, 184, 255))
    # "For you" in script + small caps line
    d.text((44, eh - 150), 'For you', font=font(FONT_SCRIPT, 96), fill=(34, 48, 94, 255))
    d.text((50, eh - 46), 'OPEN WHEN YOU HAVE A QUIET MINUTE', font=font(FONT_CAPS, 17), fill=(122, 90, 42, 255))
    env = env.rotate(4, resample=Image.BICUBIC, expand=True)
    ex, ey = 70, 150
    canvas.alpha_composite(shadow(env, 22, 170, (0, 18)), (ex, ey))
    canvas.alpha_composite(env, (ex, ey))

    # --- top line + site ---
    dd = ImageDraw.Draw(canvas)
    caps = font(FONT_CAPS, 26)
    t = 'A  CHRISTMAS  WINDOW'
    tw = dd.textlength(t, font=caps)
    dd.text((ex + 300 - tw / 2, 82), t, font=caps, fill=(232, 200, 119, 255))
    star(dd, ex + 300 - tw / 2 - 26, 96, 9, (232, 200, 119, 255))
    star(dd, ex + 300 + tw / 2 + 26, 96, 9, (232, 200, 119, 255))
    ui = font(FONT_UI, 22)
    dd.text((ex + 18, H - 60), 'vibequiz.online/xmas', font=ui, fill=(200, 196, 186, 255))

    out_dir = os.path.join(PUB, 'og'); os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f'{win}.jpg')
    rgb = canvas.convert('RGB')
    for q in (86, 80, 74, 68, 60):
        rgb.save(out, 'JPEG', quality=q, optimize=True, progressive=True)
        if os.path.getsize(out) <= 200_000:
            break
    return os.path.getsize(out), q


def make_page(win, template):
    html = template.replace('="../', '="../../')
    og = '\n'.join([
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Window Card">',
        f'<meta property="og:title" content="{OG_TITLE}">',
        f'<meta property="og:description" content="{OG_DESC}">',
        f'<meta property="og:image" content="{SITE}og/{win}.jpg">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="A green velvet Christmas envelope with a red bow and a gold wax seal">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:image" content="{SITE}og/{win}.jpg">',
        f'<meta name="description" content="{OG_DESC}">',
    ])
    assert '<!--OG-->' in html and '<body>' in html
    html = html.replace('<!--OG-->', og).replace('<body>', f'<body data-window="{win}">', 1)
    d = os.path.join(PUB, 'c', win); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('<!-- GENERATED by tools/make_assets.py from c/index.html. Do not edit by hand. -->\n' + html)


# =====================================================================================
# Pro card themes + envelope (python -I tools/make_assets.py themes)
#   raw-art/themes/<theme>/{bg,corner,frame}.png  -> public/art/themes/<theme>/*.webp
#   raw-art/envelope/{closed,seal,liner}.png      -> public/art/envelope/*.webp
#   + quality checks, public/art/themes/themes.json, tools/out/theme-sheet.png
# Pillow only (measurements via Pillow resizes/histograms, no numpy).
# =====================================================================================
import json
import math
from PIL import ImageChops, ImageStat

ART = os.path.join(PUB, 'art')
# Colour roles: name/merry/script/msg/kicker are TEXT (>= 4.5:1). gold is only for lines and ornaments
# (flourish, borders, sparkles), so it follows the non-text rule (>= 3:1) and stays golden.
CONTRAST = {'gold': 3.0}   # everything else 4.5
# A theme with 'goldShadow' keeps its bright base gold for lines: the card draws a 1px dark shadow
# behind gold lines instead (kraft: mid-tone paper, where a 3:1 gold would turn brown).
THEMES = {   # id: display name + base colours (hue identity; lightness is adjusted for contrast)
    'velvet':    {'name': 'Velvet Plaid',  'colors': {'name': '#9e1f1a', 'merry': '#1f4a2e', 'script': '#9e1f1a', 'msg': '#3a2a1c', 'gold': '#c9a24a', 'kicker': '#c9a24a'}},
    'goldnight': {'name': 'Gold Night',    'colors': {'name': '#f3cf72', 'merry': '#f6efe0', 'script': '#f3cf72', 'msg': '#ece5d6', 'gold': '#e8c877', 'kicker': '#e8c877'}},
    'snowy':     {'name': 'Snowy Silver',  'colors': {'name': '#1e3a5f', 'merry': '#2f6a8a', 'script': '#1e3a5f', 'msg': '#22303e', 'gold': '#8f9bb3', 'kicker': '#8f9bb3'}},
    'kraft':     {'name': 'Kraft Spice',   'goldShadow': 'rgba(40,25,5,.55)', 'colors': {'name': '#7a1a14', 'merry': '#1d3a24', 'script': '#7a1a14', 'msg': '#2a1a10', 'gold': '#c9a24a', 'kicker': '#c9a24a'}},
    'nativity':  {'name': 'Nativity Glow', 'colors': {'name': '#8a5a10', 'merry': '#2f4a1f', 'script': '#9e1f1a', 'msg': '#3a2a1c', 'gold': '#c9a24a', 'kicker': '#c9a24a'}},
}
MAX_KB = 130
SPEC = {   # slot: (longer side px, or exact (w, h) cover-fit), webp quality, keep alpha
    'bg': ((720, 1280), 80, False), 'corner': (600, 80, True), 'frame': (680, 80, True),
    'closed': ((900, 900), 80, False), 'seal': (300, 80, True), 'liner': ((512, 512), 75, False),
}


def save_webp(img, out, q, alpha):
    """Save at quality q; step down by 5 until <= MAX_KB. Returns (bytes, q used)."""
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img = img if alpha else img.convert('RGB')
    aq = 90
    while True:
        img.save(out, 'WEBP', quality=q, method=6, **({'alpha_quality': aq} if alpha else {}))
        if os.path.getsize(out) <= MAX_KB * 1024 or (q <= 50 and aq <= 50):
            return os.path.getsize(out), q if aq == 90 else f'{q}/a{aq}'
        if q > 60 or not alpha:
            q -= 5
            if q < 50:
                return os.path.getsize(out), q
        else:
            aq -= 20


def web_version(src_png, out, slot):
    size, q, alpha = SPEC[slot]
    im = Image.open(src_png)
    im = im.convert('RGBA') if alpha else im.convert('RGB')
    if isinstance(size, tuple):
        im = ImageOps.fit(im, size, Image.LANCZOS)
    else:
        k = size / max(im.size)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    b, qq = save_webp(im, out, q, alpha)
    return {'file': os.path.relpath(out, PUB).replace(os.sep, '/'), 'size': im.size, 'kb': round(b / 1024, 1), 'q': qq, 'ok_size': b <= MAX_KB * 1024}


# ---------- measurements ----------
def centroid(mask):
    """(cx, cy, area) of a 0/255 'L' mask, via 1-pixel-tall/wide BOX resizes (column/row means)."""
    w, h = mask.size
    area = mask.histogram()[255]
    if not area:
        return None
    cols = list(mask.resize((w, 1), Image.BOX).getdata())
    rows = list(mask.resize((1, h), Image.BOX).getdata())
    cx = sum((i + 0.5) * v for i, v in enumerate(cols)) / sum(cols)
    cy = sum((i + 0.5) * v for i, v in enumerate(rows)) / sum(rows)
    return cx, cy, area


def region_from_centre(mask_open):
    """Flood the open (255) area that touches the image centre; returns a 0/255 mask of just that region."""
    w, h = mask_open.size
    m = mask_open.point(lambda v: 128 if v else 0)
    if m.getpixel((w // 2, h // 2)) != 128:
        return Image.new('L', (w, h), 0)
    ImageDraw.floodfill(m, (w // 2, h // 2), 255)
    return m.point(lambda v: 255 if v == 255 else 0)


def transparency(img):
    hist = img.getchannel('A').histogram()
    clear = hist[0] / (img.width * img.height)
    # baked background: almost nothing transparent, or 3+ image corners fully opaque (white/checkerboard)
    pts = ((2, 2), (img.width - 3, 2), (2, img.height - 3), (img.width - 3, img.height - 3))
    opaque_corners = sum(1 for p in pts if img.getpixel(p)[3] > 250)
    return {'alpha0_pct': round(clear * 100, 1), 'opaque_corners': opaque_corners, 'needs_regen': clear < 0.05 or opaque_corners >= 3}


def frame_hole(img):
    """Transparent inner area of a frame: centre (0-1 of width/height) + same-area circle diameter (0-1 of width)."""
    a = img.getchannel('A').point(lambda v: 255 if v < 32 else 0)
    hole = region_from_centre(a)
    c = centroid(hole)
    if not c:
        return None
    cx, cy, area = c
    bx = hole.getbbox()
    return {'cx': round(cx / img.width, 4), 'cy': round(cy / img.height, 4),
            'd': round(2 * math.sqrt(area / math.pi) / img.width, 4),
            'bbox_w': round((bx[2] - bx[0]) / img.width, 4), 'bbox_h': round((bx[3] - bx[1]) / img.height, 4)}


def seal_centre(img):
    """The empty disc in the middle of the wax seal (the receiver's initial goes there).
    Centre = centre of the seal shape; radius = where the raised rim starts (edge energy jumps
    in a ring-by-ring profile). Returns centre + diameter as 0-1 of the width."""
    W = 400
    sm = img.convert('RGBA').resize((W, W), Image.LANCZOS)
    c = centroid(sm.getchannel('A').point(lambda v: 255 if v > 128 else 0))
    if not c:
        return None
    cx, cy, _ = c
    e = sm.convert('L').filter(ImageFilter.GaussianBlur(1.5)).filter(ImageFilter.FIND_EDGES)
    prof = []
    for r in range(2, W // 2, 2):
        pts = [(cx + r * math.cos(k * math.pi / 90), cy + r * math.sin(k * math.pi / 90)) for k in range(180)]
        prof.append((r, sum(e.getpixel((min(W - 1, int(x)), min(W - 1, int(y)))) for x, y in pts) / 180))
    base = sorted(v for _, v in prof[:len(prof) // 4])[len(prof) // 8] or 0.5
    for r, v in prof:
        if r > 8 and v > max(8, base * 5):
            rin = r - 4                     # last flat ring before the rim
            return {'cx': round(cx / W, 4), 'cy': round(cy / W, 4), 'd': round(2 * rin / W, 4)}
    return None


def bg_calm(img):
    """Std-dev of brightness + edge energy in the centre 60% (where the text goes)."""
    w, h = img.size
    c = img.convert('L').crop((int(w * 0.2), int(h * 0.2), int(w * 0.8), int(h * 0.8)))
    sd = ImageStat.Stat(c).stddev[0]
    edge = ImageStat.Stat(c.filter(ImageFilter.FIND_EDGES)).mean[0]
    return {'std': round(sd, 1), 'edge': round(edge, 1), 'calm': sd <= 18, 'textured': edge > 15}


def env_check(img):
    rgb = img.convert('RGB')
    w, h = rgb.size
    small = rgb.resize((300, 300), Image.BOX)
    lr = ImageStat.Stat(ImageChops.difference(small, ImageOps.mirror(small))).mean
    tb = ImageStat.Stat(ImageChops.difference(small, ImageOps.flip(small))).mean
    return {'square': w == h, 'size': (w, h), 'mirror_lr': round(sum(lr) / 3, 1), 'mirror_tb': round(sum(tb) / 3, 1)}


def flap_tip(img):
    """Where the 4 gold flap edges meet: fit a line to the gold edge in each quadrant, average the crossings."""
    W = H = 600
    rgb = img.convert('RGB').resize((W, H), Image.BOX)
    pts = {q: [] for q in ('tl', 'tr', 'bl', 'br')}
    for i, (r, g, b) in enumerate(rgb.getdata()):
        if r - b > 70 and g - b > 35 and r > 120:          # gold, not cream paper
            x, y = i % W, i // W
            if abs(x - W / 2) < W * 0.06 and abs(y - H / 2) < H * 0.06:
                continue                                   # skip the crossing itself
            if min(x, W - x, y, H - y) < W * 0.04:
                continue                                   # skip the outer border
            pts[('t' if y < H / 2 else 'b') + ('l' if x < W / 2 else 'r')].append((x, y))
    lines = {}
    for q, P in pts.items():
        if len(P) < 30:
            return None
        mx = sum(p[0] for p in P) / len(P); my = sum(p[1] for p in P) / len(P)
        sxx = sum((p[0] - mx) ** 2 for p in P); syy = sum((p[1] - my) ** 2 for p in P); sxy = sum((p[0] - mx) * (p[1] - my) for p in P)
        ang = 0.5 * math.atan2(2 * sxy, sxx - syy)
        lines[q] = (mx, my, math.cos(ang), math.sin(ang), len(P))

    def cross(a, b):
        x1, y1, dx1, dy1, _ = a
        x2, y2, dx2, dy2, _ = b
        den = dx1 * dy2 - dy1 * dx2
        if abs(den) < 1e-6:
            return None
        t = ((x2 - x1) * dy2 - (y2 - y1) * dx2) / den
        return x1 + t * dx1, y1 + t * dy1
    xs = [c for c in (cross(lines['tl'], lines['tr']), cross(lines['tr'], lines['br']),
                      cross(lines['br'], lines['bl']), cross(lines['bl'], lines['tl'])) if c]
    if not xs:
        return None
    x = sum(c[0] for c in xs) / len(xs); y = sum(c[1] for c in xs) / len(xs)
    spread = max(math.hypot(c[0] - x, c[1] - y) for c in xs) / W
    return {'x': round(x / W, 4), 'y': round(y / H, 4), 'spread': round(spread, 4), 'gold_px': {q: l[4] for q, l in lines.items()}}


# ---------- colours ----------
def hex2rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def lum(rgb):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(l1, l2):
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def bg_text_zone(img):
    """Luminance of the text area (centre 60%): mean, darkest 10% and brightest 10%, mean colour."""
    w, h = img.size
    c = img.convert('RGB').crop((int(w * 0.2), int(h * 0.2), int(w * 0.8), int(h * 0.8))).resize((120, 200), Image.BOX)
    ls = sorted(lum(p) for p in c.getdata())
    n = len(ls)
    return {'mean': sum(ls) / n, 'p10': ls[n // 10], 'p90': ls[n * 9 // 10], 'rgb': tuple(round(v) for v in ImageStat.Stat(c).mean)}


def fit_colour(hexc, zone, target=4.5):
    """Darken or lighten in 2% steps until contrast >= target against the worst part of the text zone
    (darkest 10% for dark text, brightest 10% for light text). Picks the direction that needs the smaller change."""
    base = hex2rgb(hexc)
    best = None
    for toward, worst in (((0, 0, 0), zone['p10']), ((255, 255, 255), zone['p90'])):
        for k in range(0, 101, 2):
            t = k / 100
            c = tuple(round(base[i] + (toward[i] - base[i]) * t) for i in range(3))
            cr = contrast(lum(c), worst)
            if cr >= target:
                if best is None or k < best[2]:
                    best = ('#%02x%02x%02x' % c, round(cr, 2), k)
                break
    return best or ('#000000', round(contrast(0, zone['p10']), 2), 100)


# ---------- contact sheet ----------
def checker(w, h, s=14):
    c = Image.new('RGB', (w, h), (214, 214, 214))
    d = ImageDraw.Draw(c)
    for y in range(0, h, s):
        for x in range(0, w, s):
            if (x // s + y // s) % 2:
                d.rectangle((x, y, x + s - 1, y + s - 1), fill=(168, 168, 168))
    return c


def tile(path, box, on_checker):
    im = Image.open(path).convert('RGBA')
    im.thumbnail(box, Image.LANCZOS)
    base = checker(*im.size) if on_checker else Image.new('RGB', im.size, (255, 255, 255))
    base.paste(im, (0, 0), im)
    return base


def make_sheet(report, themes_json, out):
    W, RH = 1600, 500
    ui, uib = font(FONT_UI, 15), font(FONT_UI, 20)
    symp = r'C:\Windows\Fonts\seguisym.ttf'
    sym = font(symp if os.path.exists(symp) else FONT_UI, 22)
    cap, scr = font(FONT_CAPS, 30), font(FONT_SCRIPT, 34)
    rows = list(THEMES) + ['envelope']
    sheet = Image.new('RGB', (W, 70 + RH * len(rows)), (28, 30, 38))
    d = ImageDraw.Draw(sheet)
    d.text((24, 22), 'Window Card - Pro themes + envelope - web versions (WebP) - checkerboard = real transparency',
           font=uib, fill=(240, 220, 160))
    for r, key in enumerate(rows):
        y0 = 70 + r * RH
        d.text((24, y0 + 6), key if key == 'envelope' else f"{key} - {THEMES[key]['name']}", font=uib, fill=(255, 255, 255))
        x = 24
        slots = ['bg', 'corner', 'frame'] if key != 'envelope' else ['closed', 'seal', 'liner']
        for slot in slots:
            rep = report[key][slot]
            box = (225, 400) if slot == 'bg' else (360, 360)
            t = tile(os.path.join(PUB, rep['file']), box, rep.get('alpha', False))
            sheet.paste(t, (x, y0 + 40))
            ty = y0 + 44 + t.height
            d.text((x, ty - 4), '\u2713' if rep['ok'] else '\u2717', font=sym, fill=(46, 160, 67) if rep['ok'] else (214, 48, 49))
            d.text((x + 26, ty), f"{rep['file'].split('/')[-1]}  {rep['kb']} KB  {rep['size'][0]}x{rep['size'][1]}", font=ui, fill=(230, 230, 230))
            note = rep.get('note', '')
            for i, part in enumerate(note.split(' | ')[:3]):
                d.text((x + 26, ty + 19 * (i + 1)), part, font=ui, fill=(170, 180, 200) if rep['ok'] else (255, 170, 120))
            x += max(t.width, 260) + 26
        px = W - 225 - 24
        if key != 'envelope':   # colour proof: bg + frame + text in the theme colours
            col = themes_json[key]['colors']
            bg = Image.open(os.path.join(PUB, report[key]['bg']['file'])).convert('RGB').resize((270, 480), Image.LANCZOS)
            fr = Image.open(os.path.join(PUB, report[key]['frame']['file'])).convert('RGBA').resize((190, 190), Image.LANCZOS)
            bg.paste(fr, (40, 40), fr)
            dd = ImageDraw.Draw(bg)
            for text, f, c, yy in (('A CHRISTMAS WISH FOR', ui, col['kicker'], 234), ('JAKE', cap, col['name'], 252), ('Merry Christmas', scr, col['script'], 292)):
                tw = dd.textlength(text, font=f)
                dd.text(((270 - tw) / 2, yy), text, font=f, fill=c)
            dd.text((30, 368), 'May this Christmas bring', font=ui, fill=col['msg'])
            dd.text((30, 388), 'you peace and joy.', font=ui, fill=col['msg'])
            gs = themes_json[key].get('goldShadow')
            if gs:   # rgba(r,g,b,a) -> blend a 1px shadow line under the gold line
                r_, g_, b_, a_ = [float(v) for v in gs[gs.index('(') + 1:-1].split(',')]
                sh = Image.new('RGBA', bg.size, (0, 0, 0, 0))
                ImageDraw.Draw(sh).line((30, 422, 240, 422), fill=(int(r_), int(g_), int(b_), int(a_ * 255)), width=3)
                bg.paste(sh, (0, 0), sh)
                dd = ImageDraw.Draw(bg)
            dd.line((30, 420, 240, 420), fill=col['gold'], width=3)
            sheet.paste(bg.resize((225, 400), Image.LANCZOS), (px, y0 + 40))
            d.text((px, y0 + 446), 'proof: text >= 4.5:1, gold lines >= 3:1', font=ui, fill=(170, 180, 200))
        else:                   # flap tip + initial circle markers
            env = themes_json['envelope']
            im = Image.open(os.path.join(PUB, report['envelope']['closed']['file'])).convert('RGB').resize((210, 210), Image.LANCZOS)
            if env.get('flapTip'):
                fx, fy = env['flapTip']['x'] * 210, env['flapTip']['y'] * 210
                ImageDraw.Draw(im).ellipse((fx - 7, fy - 7, fx + 7, fy + 7), outline=(214, 48, 49), width=3)
            sl = Image.open(os.path.join(PUB, report['envelope']['seal']['file'])).convert('RGBA').resize((210, 210), Image.LANCZOS)
            sb = checker(210, 210)
            sb.paste(sl, (0, 0), sl)
            if env.get('seal'):
                s = env['seal']
                rr = s['d'] * 210 / 2
                ImageDraw.Draw(sb).ellipse((s['cx'] * 210 - rr, s['cy'] * 210 - rr, s['cx'] * 210 + rr, s['cy'] * 210 + rr), outline=(214, 48, 49), width=3)
            sheet.paste(im, (px, y0 + 40)); sheet.paste(sb, (px, y0 + 270))
            d.text((px - 150, y0 + 44), 'flap tip (red ring)', font=ui, fill=(170, 180, 200))
            d.text((px - 150, y0 + 274), 'initial circle (red)', font=ui, fill=(170, 180, 200))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sheet.save(out, 'PNG', optimize=True)
    return sheet.size


def check_file(key, slot, src, out_webp):
    rep = web_version(src, out_webp, slot)
    img = Image.open(src)
    rep['alpha'] = slot in ('corner', 'frame', 'seal')
    notes, ok = [], rep['ok_size']
    if rep['alpha']:
        tr = transparency(img.convert('RGBA'))
        rep['transparency'] = tr
        notes.append(f"transparent px: {tr['alpha0_pct']}%")
        if tr['needs_regen']:
            ok = False
            notes.append('NEEDS REGEN (background baked in)')
    if not rep['ok_size']:
        notes.append(f'over {MAX_KB} KB')
    rep['ok'], rep['notes'] = ok, notes
    return rep, img


# Layout values the card uses (js/pro/themes.js EXTRA + timeline.js): photo circle centre and frame width.
THUMB_LAY = {'nativity': {'cy': 0.35, 'fwMax': 0.72}}


def make_theme_thumb(t, frame_hole):
    """Small picker thumbnail (144x256): bg + church painting in the circle + frame. ~10 KB."""
    W, H = 144, 256
    bg = Image.open(os.path.join(ART, 'themes', t, 'bg.webp')).convert('RGB').resize((W, H), Image.LANCZOS).convert('RGBA')
    fr = Image.open(os.path.join(ART, 'themes', t, 'frame.webp')).convert('RGBA')
    lay = THUMB_LAY.get(t, {})
    cy = H * lay.get('cy', 0.375)
    fw = W * min(lay.get('fwMax', 0.84), 0.54 / frame_hole['d'])
    d = fw * frame_hole['d'] * 1.05
    hero = os.path.join(PUB, 'assets', 'art', 'hero', 'church', 'hero-church-alpine-sm.webp')
    if os.path.exists(hero):
        ph = ImageOps.fit(Image.open(hero).convert('RGBA'), (round(d), round(d)), Image.LANCZOS)
        m = Image.new('L', ph.size, 0)
        ImageDraw.Draw(m).ellipse((0, 0, ph.width - 1, ph.height - 1), fill=255)
        bg.paste(ph, (round(W / 2 - d / 2), round(cy - d / 2)), m)
    frs = fr.resize((round(fw), round(fw)), Image.LANCZOS)
    bg.alpha_composite(frs, (round(W / 2 - fw * frame_hole['cx']), round(cy - fw * frame_hole['cy'])))
    out = os.path.join(ART, 'themes', t, 'thumb.webp')
    bg.convert('RGB').save(out, 'WEBP', quality=72, method=6)
    return os.path.getsize(out)


def make_themes():
    rt, re_ = os.path.join(RAW, 'themes'), os.path.join(RAW, 'envelope')
    report, out_json = {}, {}
    for t, meta in THEMES.items():
        report[t] = {}
        for slot in ('bg', 'corner', 'frame'):
            rep, img = check_file(t, slot, os.path.join(rt, t, f'{slot}.png'), os.path.join(ART, 'themes', t, f'{slot}.webp'))
            if slot == 'frame':
                rep['hole'] = frame_hole(img.convert('RGBA'))
                if rep['hole']:
                    h = rep['hole']
                    rep['notes'].append(f"hole cx {h['cx']:.3f} cy {h['cy']:.3f} d {h['d']:.3f}")
                else:
                    rep['ok'] = False
                    rep['notes'].append('no transparent centre found')
            if slot == 'bg':
                c = rep['calm'] = bg_calm(img)
                rep['notes'].append(f"centre 60%: brightness std {c['std']}, edges {c['edge']}" + ('' if c['calm'] else '  -> BUSY') + ('  -> grainy texture' if c['textured'] else ''))
            rep['note'] = ' | '.join(rep['notes'])
            report[t][slot] = rep
        zone = bg_text_zone(Image.open(os.path.join(rt, t, 'bg.png')))
        dark = zone['mean'] < 0.35
        cols, cr, shift = {}, {}, {}
        for k, v in meta['colors'].items():
            if k == 'gold' and meta.get('goldShadow'):
                cols[k], shift[k] = v, 0
                cr[k] = round(contrast(lum(hex2rgb(v)), zone['p10']), 2)   # bare, before the shadow
                continue
            cols[k], cr[k], shift[k] = fit_colour(v, zone, CONTRAST.get(k, 4.5))
        report[t]['colors'] = {'bg_rgb': zone['rgb'], 'dark_bg': dark, 'contrast': cr, 'shift_pct': shift, 'base': meta['colors'], 'final': cols}
        h = report[t]['frame'].get('hole') or {}
        out_json[t] = {'name': meta['name'], 'frame': {k: h.get(k) for k in ('cx', 'cy', 'd')}, 'colors': cols,
                       'goldShadow': meta.get('goldShadow')}

    report['envelope'], env = {}, {}
    for slot in ('closed', 'seal', 'liner'):
        rep, img = check_file('envelope', slot, os.path.join(re_, f'{slot}.png'), os.path.join(ART, 'envelope', f'{slot}.webp'))
        if slot == 'seal':
            env['seal'] = seal_centre(img)
            if env['seal']:
                s = env['seal']
                rep['notes'].append(f"initial circle cx {s['cx']:.3f} cy {s['cy']:.3f} d {s['d']:.3f}")
        if slot == 'closed':
            ec = rep['env'] = env_check(img)
            env['flapTip'] = flap_tip(img)
            rep['notes'].append(f"square: {'yes' if ec['square'] else 'NO'} | mirror diff L/R {ec['mirror_lr']}, T/B {ec['mirror_tb']} (0-255)")
            if env['flapTip']:
                f = env['flapTip']
                rep['notes'].append(f"flap tip x {f['x']:.3f} y {f['y']:.3f} (lines agree within {f['spread']:.3f})")
            else:
                rep['notes'].append('flap tip not found')
            if not ec['square']:
                rep['ok'] = False
        rep['note'] = ' | '.join(rep['notes'])
        report['envelope'][slot] = rep
    ft = env.get('flapTip')
    out_json['envelope'] = {'seal': env.get('seal'), 'flapTip': {'x': ft['x'], 'y': ft['y']} if ft else None}

    for t in THEMES:   # picker thumbnails for the sender page
        if out_json[t]['frame'].get('d'):
            print(f"   thumb  art/themes/{t}/thumb.webp  {make_theme_thumb(t, out_json[t]['frame']) / 1024:.1f} KB")
    jp = os.path.join(ART, 'themes', 'themes.json')
    with open(jp, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out_json, f, indent=2, ensure_ascii=False)
        f.write('\n')
    outd = os.path.join(HERE, 'out')
    sheet = make_sheet(report, out_json, os.path.join(outd, 'theme-sheet.png'))
    with open(os.path.join(outd, 'theme-report.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(report, f, indent=1, ensure_ascii=False, default=str)
    for key, slots in report.items():
        for slot, rep in slots.items():
            if slot == 'colors':
                print(f"   {key:9} colours: bg {rep['bg_rgb']} ({'dark' if rep['dark_bg'] else 'light'}), contrast {rep['contrast']}, shifted % {rep['shift_pct']}")
                continue
            print(f"{'OK' if rep['ok'] else 'XX'}  {rep['file']:34} {rep['size'][0]:>4}x{rep['size'][1]:<4} {rep['kb']:6.1f} KB q{rep['q']}  {rep['note']}")
    print('themes.json:', jp, '| sheet', sheet, '->', os.path.join(outd, 'theme-sheet.png'))


def main():
    with open(os.path.join(PUB, 'c', 'index.html'), encoding='utf-8') as f:
        template = f.read()
    for win in WINDOWS:
        src_path = os.path.join(PUB, 'windows', win, 'bg.webp')
        src = Image.open(src_path).convert('RGB')
        tb = make_thumb(win, src)
        ob, q, og_src = make_og(win, src)
        make_page(win, template)
        print(f'{win:9} thumb {tb:>7,} B   og {ob:>7,} B (q{q}, {og_src})   page c/{win}/index.html')


if __name__ == '__main__':
    import sys
    if sys.argv[1:] == ['themes']:
        make_themes()
    else:
        main()
