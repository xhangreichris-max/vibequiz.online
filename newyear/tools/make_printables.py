"""make_printables.py: the printables of /newyear/vision-board/ from data/vision.json, as vector PDFs (A4, gold foil
gradients, fonts embedded) + a 300 dpi PNG of the word sheet + small WebP previews for the page.
  2027-vision-board-words.pdf / .png       the word sheet (1 page)
  2027-vision-board-quote-cards.pdf        the 30 quotes as cards (3 pages, 10 a page)
  2027-funny-goals-cards.pdf               the funny goals (1 page)
  festive-loom-word-cards.pdf              word cards on the woven pattern (1 page)
Local only (the deploy just copies the files): pip install reportlab fonttools brotli pillow, and pdftoppm (poppler).
   python newyear/tools/make_printables.py
"""
import json
import os
import shutil
import subprocess
import tempfile

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as RLFont
from reportlab.pdfgen import canvas

HERE = os.path.dirname(os.path.abspath(__file__))
NY = os.path.dirname(HERE)
OUT = os.path.join(NY, "public", "vision-board", "files")
PRE = os.path.join(NY, "public", "vision-board", "preview")
FONTS = os.path.join(NY, "..", "xmas", "public", "fonts")
os.makedirs(OUT, exist_ok=True)
os.makedirs(PRE, exist_ok=True)
TMP = tempfile.mkdtemp()
LOOM_CROPS = lambda h, b: (round(h * 0.47), round(h * 0.70) - b // 2)   # two bands of the Sunrise cloth, no fringe
D = json.load(open(os.path.join(NY, "data", "vision.json"), encoding="utf-8"))
W, H = 210 * mm, 297 * mm
GOLD = [HexColor(c) for c in ("#8a6526", "#f7e4a8", "#c79a4c", "#fff6d8", "#b98d43", "#e9cc86", "#9a7230")]
BRONZE = [HexColor(c) for c in ("#4a2a16", "#a8754e", "#5e3a24", "#b07f58", "#4e2e1a")]
CALM = {"g": [HexColor(c) for c in ("#e2c17c", "#f7e4a8", "#d9b468", "#fbeec4", "#e0bf78")],    # sentences: gentler bands, easy to read
        "b": [HexColor(c) for c in ("#4a2a16", "#73482c", "#4e2e1a")]}
INK = {"K": ("#0d0b0a", GOLD), "E": ("#0f4a35", GOLD), "B": ("#5e1224", GOLD), "I": ("#f3ead8", BRONZE), "C": ("#e9d3b0", BRONZE)}
typo = lambda s: s.replace("'", "\u2019").replace(' "', " \u201c").replace('" ', "\u201d ").replace('"', "\u201d")


def font(name, file, **axes):
    f = TTFont(os.path.join(FONTS, file))
    if "fvar" in f:
        have = {a.axisTag: a for a in f["fvar"].axes}
        f = instancer.instantiateVariableFont(f, {t: axes.get(t, a.defaultValue) for t, a in have.items()})
    f.flavor = None
    p = os.path.join(TMP, name + ".ttf")
    f.save(p)
    pdfmetrics.registerFont(RLFont(name, p))


font("caps", "cinzel-latin.woff2", wght=600)
font("script", "great-vibes-latin.woff2")
font("serif", "cormorant-garamond-italic-latin.woff2", wght=500)
SW = pdfmetrics.stringWidth
SCALE = {"caps": 1.0, "script": 1.32, "serif": 1.16}        # the same optical height for the three faces
RISE = {"caps": 0.35, "script": 0.26, "serif": 0.24}        # baseline below the middle, as a share of the size


def foil(c, text, f, size, cx, y, stops):
    """one line of text filled with the foil gradient (the letters are a clip path, so it stays sharp at any size)"""
    w = SW(text, f, size)
    c.saveState()
    t = c.beginText(cx - w / 2, y)
    t.setFont(f, size)
    t.setTextRenderMode(7)
    t.textOut(text)
    c.drawText(t)
    c.linearGradient(cx - w / 2 - 4, y + size * 0.4, cx + w / 2 + 4, y - size * 0.1, stops, [i / (len(stops) - 1) for i in range(len(stops))], extend=True)
    c.restoreState()


def tag(c, x, y, w, h, ink, inset=1.5 * mm):
    bg, st = INK[ink]
    c.setFillColor(HexColor(bg))
    c.rect(x, y, w, h, stroke=0, fill=1)
    c.setStrokeColor(st[2])
    c.setLineWidth(0.5)
    c.rect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, stroke=1, fill=0)
    if ink in "IC":                                         # a pale tag needs an edge to cut along
        c.setStrokeColor(HexColor("#b9a888"))
        c.setLineWidth(0.25)
        c.rect(x, y, w, h, stroke=1, fill=0)


def wrap(text, f, size, maxw):
    lines, line = [], ""
    for w in text.split():
        t = (line + " " + w).strip()
        if SW(t, f, size) > maxw and line:
            lines.append(line)
            line = w
        else:
            line = t
    return lines + [line]


def balanced(text, f, size, maxw):
    """the narrowest wrap with the same number of lines: no single word left on the last line"""
    n = len(wrap(text, f, size, maxw))
    w = maxw
    while w > maxw * 0.45 and len(wrap(text, f, size, w * 0.97)) == n and max(SW(l, f, size) for l in wrap(text, f, size, w * 0.97)) <= w * 0.97:
        w *= 0.97
    return wrap(text, f, size, w)


def doc(name, title):
    c = canvas.Canvas(os.path.join(OUT, name), pagesize=(W, H), pageCompression=1)
    c.setTitle(title)
    c.setAuthor("vibequiz.online")
    return c


def head(c, left, right="Print at 100% on A4, or Fit to page on US Letter"):
    c.setFillColor(HexColor("#6b5a3c"))
    c.setFont("caps", 7.5)
    c.drawString(12 * mm, H - 10.5 * mm, left)
    c.setFont("serif", 9)
    c.drawRightString(W - 12 * mm, H - 10.5 * mm, right)
    c.drawCentredString(W / 2, 7.5 * mm, "Free from vibequiz.online/newyear/vision-board")


def words():
    c = doc("2027-vision-board-words.pdf", "2027 vision board words (free printable)")
    head(c, "2027 VISION BOARD WORDS")
    M, G = 12 * mm, 2.6 * mm
    rows = D["sheet"]
    top, bot = H - 14 * mm, 12 * mm
    weights = [1.55] + [1] * (len(rows) - 1)
    unit = (top - bot - G * (len(rows) - 1)) / sum(weights)
    y = top
    for r, k in zip(rows, weights):
        h = unit * k
        y -= h
        # every tag is as wide as its word needs; the row is stretched to fill the sheet
        size = h * 0.40
        nat = [SW(typo(t), f, size * SCALE[f]) + 11 * mm for t, f, _, _ in r]
        room = W - 2 * M - G * (len(r) - 1)
        grow = room / sum(nat)
        if grow < 1:
            size *= grow * 0.97
        x = M
        for (t, f, ink, _), n in zip(r, nat):
            w = n * grow
            tag(c, x, y, w, h, ink)
            s = size * SCALE[f] * min(1.22, max(1, grow * 0.96) if grow > 1 else 1)
            s = min(s, s * (w - 8 * mm) / SW(typo(t), f, s))
            foil(c, typo(t), f, s, x + w / 2, y + h / 2 - s * RISE[f], INK[ink][1])
            x += w + G
        y -= G
    c.save()


def cards(name, title, left, texts, inks):
    c = doc(name, title)
    M, G = 12 * mm, 3 * mm
    cw, ch = (W - 2 * M - G) / 2, (H - 26 * mm - 4 * G) / 5
    for i, t in enumerate(texts):
        k = i % 10
        if k == 0:
            if i:
                c.showPage()
            head(c, left)
        x, y = M + (k % 2) * (cw + G), H - 14 * mm - (k // 2 + 1) * ch - (k // 2) * G
        ink = inks[(i + i // 2) % len(inks)]
        tag(c, x, y, cw, ch, ink, 2 * mm)
        t = typo(t)
        s = 26
        while True:
            ls = balanced(t, "serif", s, cw - 15 * mm)
            if len(ls) * s * 1.14 <= ch - 17 * mm:
                break
            s -= 0.5
        yy = y + ch / 2 + (len(ls) - 1) * s * 1.14 / 2 - s * 0.24
        for l in ls:
            foil(c, l, "serif", s, x + cw / 2, yy, CALM["b" if ink in "IC" else "g"])
            yy -= s * 1.14
    c.save()


def loom():
    c = doc("festive-loom-word-cards.pdf", "Festive Loom word cards for a 2027 vision board (free printable)")
    head(c, "FESTIVE LOOM WORD CARDS")
    M, G = 12 * mm, 3 * mm
    cw, ch = (W - 2 * M - G) / 2, (H - 26 * mm - 3 * G) / 4
    im = Image.open(os.path.join(HERE, "_src", "loom-sunrise.png")).convert("RGB")        # our Sunrise fabric (make_loom_boards.py)
    a, b = im.width, round(im.width * ch / cw)
    crops = []
    for j, top in enumerate(LOOM_CROPS(im.height, b)):
        p = os.path.join(TMP, f"loom{j}.jpg")
        im.crop((0, top, a, top + b)).save(p, quality=90)
        crops.append(p)
    for i, t in enumerate(D["loom"]):
        x, y = M + (i % 2) * (cw + G), H - 14 * mm - (i // 2 + 1) * ch - (i // 2) * G
        c.drawImage(crops[(i + i // 2) % 2], x, y, cw, ch)
        iw, ih = cw * 0.72, ch * 0.50
        px, py = x + (cw - iw) / 2, y + (ch - ih) / 2
        tag(c, px, py, iw, ih, "I")
        s = 27
        foil(c, t.upper(), "caps", s, x + cw / 2, y + ch / 2 - s * RISE["caps"], BRONZE)
    c.save()


def preview(pdf, name, width, page=1, png=None):
    base = os.path.join(TMP, "p")
    if not shutil.which("pdftoppm"):                       # no poppler here: keep the preview that is there
        print("pdftoppm not found, preview kept:", name)
        return
    subprocess.run(["pdftoppm", "-r", "300", "-png", "-f", str(page), "-l", str(page), "-singlefile", os.path.join(OUT, pdf), base], check=True)
    im = Image.open(base + ".png").convert("RGB")
    if png:
        im.save(os.path.join(OUT, png), optimize=True, dpi=(300, 300))
    im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(os.path.join(PRE, name), quality=82, method=6)


if __name__ == "__main__":
    words()
    cards("2027-vision-board-quote-cards.pdf", "30 quote cards for a 2027 vision board (free printable)", "2027 QUOTE CARDS", D["quotes"], "KEBIC")
    cards("2027-funny-goals-cards.pdf", "Honest 2027 goals (free printable)", "HONEST 2027 GOALS", D["funny"], "IKCBE")
    loom()
    preview("2027-vision-board-words.pdf", "word-sheet.webp", 640, png="2027-vision-board-words.png")
    preview("festive-loom-word-cards.pdf", "loom-cards.webp", 640)
    # the square card behind "Save as image" for the loom words
    Image.open(os.path.join(HERE, "_src", "loom-card.png")).convert("RGB").save(os.path.join(NY, "public", "vision-board", "loom-card.jpg"), quality=86, optimize=True, progressive=True)
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, "KB")
