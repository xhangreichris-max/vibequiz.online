"""pages.py: the New Year pages in dist/newyear/ (called by build.py after public/ is copied).

- index.html: fills {{CARD_GRID}} with a plain link per card (the grid works and is crawlable without JS;
  gallery.js redraws it with filters and twinkles).
Returns [(url, lastmod)] for the sitemap. The receiver page /newyear/c/ is noindex and not listed.
"""
import html
import json
import os
from datetime import date


def build(dist_ny, site):
    man = os.path.join(dist_ny, "cards", "cards.json")
    cards = json.load(open(man, encoding="utf-8")).get("cards", []) if os.path.exists(man) else []
    tiles = "".join(
        f'<a class="tile" href="/newyear/make/?card={html.escape(c["id"])}" data-id="{html.escape(c["id"])}">'
        f'<img src="/newyear/cards/{html.escape(c["thumb"])}" alt="{html.escape(c["name"])} New Year card" loading="lazy" width="270" height="480">'
        f'<span>{html.escape(c["name"])}</span></a>' for c in cards)
    idx = os.path.join(dist_ny, "index.html")
    with open(idx, encoding="utf-8") as f:
        page = f.read()
    with open(idx, "w", encoding="utf-8") as f:
        f.write(page.replace("{{CARD_GRID}}", tiles))
    base = site.get("base_url", "https://vibequiz.online")
    today = date.today().isoformat()
    return [(f"{base}/newyear/", today), (f"{base}/newyear/make/", today)]
