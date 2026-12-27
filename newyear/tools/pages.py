"""pages.py: the New Year pages in dist/newyear/ (called by build.py after newyear/public/ is copied).

- index.html: fills {{CARD_GRID}} with a plain link per card (works and is crawlable without JS; gallery.js redraws
  it with filters, twinkles and the in-feed ads).
- card/<id>/index.html: one page per card with that card's OG image (og/cards/<id>.jpg, tools/make_og.mjs), for
  Pinterest pins and sharing; "Use this card" opens the maker with it.
- smartlink.json: {"url": site.json newyear_smartlink} for the sponsored chips (empty = chips hidden).
Returns [(url, lastmod)] for the sitemap. The receiver page /newyear/c/ is noindex and not listed.
"""
import html
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import board_pages  # noqa: E402  (/newyear/wallpapers/ and /newyear/vision-board/)

REL = {"Mom": "Mom", "Dad": "Dad", "Friend": "friends", "Love": "your love", "Sibling": "siblings", "Colleague": "colleagues", "Far": "someone far away"}


def card_page(c, cards, base):
    e = html.escape
    rel = [REL[r] for r in c["tags"].get("relation", []) if r in REL]
    who = ", ".join(rel[:-1]) + (" and " + rel[-1] if len(rel) > 1 else (rel[0] if rel else "anyone"))
    title = f"{c['name']} New Year 2027 Card (Free, with Name)"
    desc = f"Free animated {c['name']} New Year 2027 card for {who}. Add their name, a message and a photo; they open it by untying a ribbon, scratching gold foil or at midnight."
    url = f"{base}/newyear/card/{c['id']}/"
    others = [o for o in cards if o["id"] != c["id"]]
    same = [o for o in others if set(o["tags"].get("relation", [])) & set(c["tags"].get("relation", [])) - {"Everyone"}][:4] or others[:4]
    rel_html = "".join(f'<a class="tile" href="/newyear/card/{e(o["id"])}/"><img src="/newyear/cards/{e(o["thumb"])}" alt="{e(o["name"])} New Year card" loading="lazy" width="270" height="480"><span>{e(o["name"])}</span></a>' for o in same)
    th = c.get("theme", {})
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="{e(th.get('bg', '#1d1711'))}">
<meta property="og:type" content="website"><meta property="og:url" content="{url}">
<meta property="og:title" content="{e(c['name'])}: a free New Year 2027 card">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{base}/newyear/og/cards/{e(c['id'])}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/newyear/css/ny.css">
<style>body{{background:radial-gradient(120% 70% at 50% 0%,{e(th.get('bg', '#1d1711'))} 0%,{e(th.get('bg2', '#060506'))} 70%,#030303 100%) fixed}} .her{{display:flex;gap:12px;align-items:center;max-width:30em;margin:4px auto 0;color:#e9dcc0;font-size:15px;line-height:1.35}} .her img{{border-radius:10px;flex:none;box-shadow:0 0 0 1px #e7c98340}} .big{{width:72%;margin:0 auto;border-radius:18px;box-shadow:0 26px 70px #000c,0 0 0 1px #e7c98330;display:block;height:auto;aspect-ratio:9/16;object-fit:cover}}</style>
</head>
<body>
<div class="app">
<div class="top"><a class="brand" href="/newyear/"><b>vibequiz</b> · New Year 2027</a><a class="btn sm" href="/newyear/">All cards</a></div>
<header class="hero"><h1>{e(c['name'])} New Year card</h1><p>A free animated New Year 2027 card for {e(who)}.</p></header>
<img class="big" src="/newyear/cards/{e(c['image'])}" alt="{e(c['name'])} New Year 2027 card design" width="1080" height="1920">
<a class="btn pri" href="/newyear/make/?card={e(c['id'])}">Use this card</a>
<p style="text-align:center;margin:0;color:#e9dcc0">Add their name, your message and a photo. They open it by untying a ribbon, scratching gold foil, or at midnight on 1 January. Free, no sign-up, no app.</p>{heritage(c)}
<h2 style="font-size:16px;color:var(--gold);margin:14px 0 0;text-align:center">More cards like this</h2>
<div class="grid">{rel_html}</div>
<p class="foot">Card art created with AI. <a href="/newyear/">All New Year cards</a> · <a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a></p>
</div>
</body>
</html>
"""


def heritage(c):
    """cards that open in the Raivat Heritage cloth by default say so, with a small swatch of the cloth"""
    fab = (c.get("wrap") or {}).get("fabric", "")
    if not fab.startswith("heritage"):
        return ""
    how = "they tap the knot and the cloth unfolds" if c["wrap"].get("reveal") == "bundle" else "they swipe and the cloth curtain opens"
    return (f'<p class="her"><img src="/newyear/loom/{fab}-sw.webp" alt="Raivat Heritage cloth, inspired by the Tangkhul Raivat Kachon" width="72" height="72" loading="lazy">'
            f'<span>It comes wrapped in <b>Raivat Heritage</b> cloth, inspired by the Tangkhul Raivat Kachon: {how}.</span></p>')


def build(dist_ny, site, smartlink=""):
    man = os.path.join(dist_ny, "cards", "cards.json")
    cards = json.load(open(man, encoding="utf-8")).get("cards", []) if os.path.exists(man) else []
    base = site.get("base_url", "https://vibequiz.online")
    e = html.escape
    tiles = "".join(
        f'<a class="tile" href="/newyear/make/?card={e(c["id"])}" data-id="{e(c["id"])}">'
        f'<img src="/newyear/cards/{e(c["thumb"])}" alt="{e(c["name"])} New Year card" loading="lazy" width="270" height="480">'
        f'<span>{e(c["name"])}</span></a>' for c in cards)
    idx = os.path.join(dist_ny, "index.html")
    with open(idx, encoding="utf-8") as f:
        page = f.read()
    with open(idx, "w", encoding="utf-8") as f:
        f.write(page.replace("{{CARD_GRID}}", tiles))
    for c in cards:
        d = os.path.join(dist_ny, "card", c["id"])
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(card_page(c, cards, base))
    url = smartlink if isinstance(smartlink, str) and smartlink.startswith("https://") else ""
    with open(os.path.join(dist_ny, "smartlink.json"), "w", encoding="utf-8") as f:
        json.dump({"url": url}, f)
    today = date.today().isoformat()
    boards = [(u, today) for u in board_pages.build(dist_ny, base, cards)] if cards else []
    return [(f"{base}/newyear/", today), (f"{base}/newyear/make/", today)] + boards + [(f"{base}/newyear/card/{c['id']}/", today) for c in cards]
