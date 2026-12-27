"""make_loom_boards.py: the Festive Loom pictures of /newyear/wallpapers/ and /newyear/vision-board/, from OUR fabrics in
newyear/loom-src/ (git-ignored sources, like make_loom.py):
  wallpapers/files/festive-loom.jpg + preview   Raivat Heritage cloth, 1080x1920, top 34% calmed for the clock
  vision-board/loom-card.jpg                   Sunrise cloth, square, with an ivory paper card (Save as image, loom words)
  vision-board/loom-strip.jpg                  Sunrise cloth strip behind each loom word on the page
  vision-board/files/festive-loom-word-cards.pdf + preview/loom-cards.webp   the 8 printable word cards on Sunrise
Also writes tools/_src/festive-loom.png and _src/loom-sunrise.png, which make_wallpapers.mjs / make_printables.py read.
  pip install reportlab fonttools brotli pillow numpy && python newyear/tools/make_loom_boards.py
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
NY = os.path.dirname(HERE)
SRC, TMP_SRC = os.path.join(NY, "loom-src"), os.path.join(HERE, "_src")
PUB = os.path.join(NY, "public")
os.makedirs(TMP_SRC, exist_ok=True)
sys.path.insert(0, HERE)
import make_printables as P  # noqa: E402  (registers the fonts; nothing else runs on import)


def fabric(name, w, h):
    return Image.open(os.path.join(SRC, f"loom-fabric-{name}.png")).convert("RGB").resize((w, h), Image.LANCZOS)


def jpg(im, path, limit_kb, q=92):
    while True:
        im.save(path, quality=q, optimize=True, progressive=True, subsampling=0 if q >= 90 else 2)
        if os.path.getsize(path) <= limit_kb * 1024 or q <= 72:
            return q
        q -= 4


def wallpaper():
    W, H = 1080, 1920
    im = fabric("heritage", W, H)
    a = np.asarray(im, float) / 255
    y = np.arange(H)[:, None] / H
    # a soft dark veil: deepest at the very top, still calm at 34% (the clock, date and widgets), gone by 46%
    t = np.clip((y - 0.27) / 0.19, 0, 1)
    veil = 0.84 - 0.12 * np.clip(y / 0.30, 0, 1)
    k = veil * (1 - t * t * (3 - 2 * t))
    soft = np.asarray(im.filter(ImageFilter.GaussianBlur(6)), float) / 255   # the motifs go quiet under the clock
    lum = soft.mean(axis=2, keepdims=True)
    calm = soft * 0.5 + lum * 0.5
    mix = a * (1 - k[..., None]) + calm * k[..., None]
    out = mix * (1 - k[..., None]) + np.array([0.05, 0.035, 0.03]) * k[..., None]
    out = np.clip(out + (np.random.default_rng(7).random(out.shape) - 0.5) / 255, 0, 1)   # dither: no banding in the dark
    im = Image.fromarray((out * 255 + 0.5).astype(np.uint8))
    im.save(os.path.join(TMP_SRC, "festive-loom.png"))
    q = jpg(im, os.path.join(PUB, "wallpapers", "files", "festive-loom.jpg"), 700)
    im.resize((400, 711), Image.LANCZOS).save(os.path.join(PUB, "wallpapers", "preview", "festive-loom.webp"), quality=76, method=6)
    print("festive-loom.jpg q", q, os.path.getsize(os.path.join(PUB, "wallpapers", "files", "festive-loom.jpg")) // 1024, "KB")


def sunrise():
    im = fabric("sunrise", 1080, 1920)
    im.save(os.path.join(TMP_SRC, "loom-sunrise.png"))
    return im


def loom_card(sr):
    W = 1080
    top = round(1920 * 0.28)
    im = sr.crop((0, top, W, top + W))
    box = (150, 250, W - 150, W - 250)
    sh = Image.new("L", (W, W))
    ImageDraw.Draw(sh).rectangle((box[0] + 2, box[1] + 14, box[2] + 2, box[3] + 18), fill=210)
    im = Image.composite(Image.new("RGB", (W, W), (24, 14, 10)), im, sh.filter(ImageFilter.GaussianBlur(18)))
    rng = np.random.default_rng(3)
    n = np.asarray(Image.fromarray((rng.random((W, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), float) / 255
    pap = np.clip(np.array([0xf3, 0xea, 0xd8]) / 255 * (1 + (n[..., None] - 0.5) * 0.10), 0, 1)
    im.paste(Image.fromarray((pap * 255).astype(np.uint8)).crop(box), box[:2])
    d = ImageDraw.Draw(im)
    d.rectangle((box[0] + 22, box[1] + 22, box[2] - 23, box[3] - 23), outline=(185, 141, 67), width=3)
    d.rectangle((box[0] + 31, box[1] + 31, box[2] - 32, box[3] - 32), outline=(203, 170, 104), width=1)
    p = os.path.join(PUB, "vision-board", "loom-card.jpg")
    jpg(im, p, 250, 86)
    print("loom-card.jpg", os.path.getsize(p) // 1024, "KB")


def loom_strip(sr):
    top = round(1920 * 0.70) - 427 * 1080 // 720 // 2
    im = sr.crop((0, top, 1080, top + 427 * 1080 // 720)).resize((720, 427), Image.LANCZOS)
    p = os.path.join(PUB, "vision-board", "loom-strip.jpg")
    jpg(im, p, 90, 84)
    print("loom-strip.jpg", os.path.getsize(p) // 1024, "KB")


def pdf_and_preview(sr):
    """the PDF (vector text, cloth as pictures) and a page preview drawn the same way with Pillow (no poppler needed)"""
    P.loom()
    mm, Wp, Hp = P.mm, P.W, P.H
    S = 640 / Wp
    px = lambda v: round(v * S)
    page = Image.new("RGB", (640, px(Hp)), "white")
    d = ImageDraw.Draw(page)
    caps = lambda s: ImageFont.truetype(os.path.join(P.TMP, "caps.ttf"), max(6, round(s * S)))
    serif = lambda s: ImageFont.truetype(os.path.join(P.TMP, "serif.ttf"), max(6, round(s * S)))
    ink = (0x6b, 0x5a, 0x3c)
    d.text((px(12 * mm), px(10.5 * mm)), "FESTIVE LOOM WORD CARDS", font=caps(7.5), fill=ink, anchor="ls")
    d.text((px(Wp - 12 * mm), px(10.5 * mm)), "Print at 100% on A4, or Fit to page on US Letter", font=serif(9), fill=ink, anchor="rs")
    d.text((320, px(Hp - 7.5 * mm)), "Free from vibequiz.online/newyear/vision-board", font=serif(9), fill=ink, anchor="ms")
    M, G = 12 * mm, 3 * mm
    cw, ch = (Wp - 2 * M - G) / 2, (Hp - 26 * mm - 3 * G) / 4
    b = round(sr.width * ch / cw)
    crops = [sr.crop((0, t, sr.width, t + b)) for t in P.LOOM_CROPS(sr.height, b)]
    for i, t in enumerate(P.D["loom"]):
        x, y = M + (i % 2) * (cw + G), 14 * mm + (i // 2) * (ch + G)            # top-down here (PDF counts from the bottom)
        page.paste(crops[(i + i // 2) % 2].resize((px(cw), px(ch)), Image.LANCZOS), (px(x), px(y)))
        iw, ih = cw * 0.72, ch * 0.50
        bx, by = x + (cw - iw) / 2, y + (ch - ih) / 2
        d.rectangle((px(bx), px(by), px(bx + iw), px(by + ih)), fill=(0xf3, 0xea, 0xd8))
        d.rectangle((px(bx + 1.5 * mm), px(by + 1.5 * mm), px(bx + iw - 1.5 * mm), px(by + ih - 1.5 * mm)), outline=(0x5e, 0x3a, 0x24), width=1)
        d.text((px(x + cw / 2), px(y + ch / 2 + 27 * P.RISE["caps"])), t.upper(), font=caps(27), fill=(0x6a, 0x40, 0x26), anchor="ms")
    page.save(os.path.join(PUB, "vision-board", "preview", "loom-cards.webp"), quality=82, method=6)
    print("festive-loom-word-cards.pdf", os.path.getsize(os.path.join(P.OUT, "festive-loom-word-cards.pdf")) // 1024, "KB")


if __name__ == "__main__":
    wallpaper()
    sr = sunrise()
    loom_card(sr)
    loom_strip(sr)
    pdf_and_preview(sr)
