"""Window Card: build the generated files in xmas/public/ (run after changing paintings or c/index.html).

    cd C:\\Projects\\vibequiz.online\\xmas
    python -I tools/make_assets.py

Makes, for each window:
  public/windows/<id>/thumb.webp   360x450 picker thumbnail
  public/og/<id>.jpg               1200x630 link-preview image from raw-art/og-<id>.png (else og-universal.png), ~q82
  public/c/<id>/index.html         card page = public/c/index.html + its own OG tags + data-window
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
    main()
