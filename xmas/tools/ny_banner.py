"""ny_banner.py: the slim "Christmas is over" top banner on the /xmas/ pages, pointing to the New Year cards.
    build(dist_xmas) → [the pages that got it]      (called by build.py after every /xmas/ page exists)

Where it goes: every /xmas/ page EXCEPT the Pro maker and its pages (pro/), the paid Family Express page and its
receiver (family/), the receivers (c/ card links, express/ride/), the ad frame (ads/) and the page that already is about
New Year (wishes/new-year-2027/). New /xmas/ pages get it automatically; add receivers or paid pages to SKIP.

No layout shift: the banner is part of the HTML (in normal flow, a fixed 40 px, system font; one line on wide screens,
two centred lines on a narrow phone, inside the same 40 px), so it is there
on the first paint. Once dismissed, a tiny script in <head> marks <html class="nyb-off"> before the body is drawn, so it
never appears and then disappears. The dismissal is remembered in localStorage (vq-nyb); a blocked storage just means the
banner shows again on the next page."""
import os

SKIP = ("pro/", "family/", "c/", "express/ride/", "ads/", "wishes/new-year-2027/")
HREF = "/newyear/?utm_source=xmas&amp;utm_medium=banner"
HEAD = """<script>try{if(localStorage.getItem('vq-nyb')==='1')document.documentElement.classList.add('nyb-off')}catch(e){}</script>
<style>.nyb{position:relative;z-index:60;display:flex;align-items:center;justify-content:center;box-sizing:border-box;height:40px;margin:0;
padding:0 44px;background:linear-gradient(90deg,#120c05,#2a1d0a 50%,#120c05);border-bottom:1px solid rgba(232,200,130,.35);
font:600 clamp(12px,3.3vw,14px)/40px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.01em}
.nyb a{color:#f3dca0;text-decoration:none;text-align:center;line-height:17px;max-width:100%;overflow:hidden;
display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.nyb a:hover,.nyb a:focus-visible{text-decoration:underline;text-underline-offset:3px}
.nyb button{position:absolute;right:4px;top:4px;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:none;
color:#e7c983;font:400 22px/32px system-ui,sans-serif;cursor:pointer}
.nyb button:hover,.nyb button:focus-visible{background:rgba(232,200,130,.14)}
.nyb-off .nyb{display:none}</style>
"""
BAR = (f'<div class="nyb" id="nyb" role="region" aria-label="New Year cards">'
       f'<a href="{HREF}">Christmas is over 🎄 Send a New Year 2027 card instead →</a>'
       '<button type="button" aria-label="Dismiss" title="Dismiss">×</button></div>'
       "<script>document.querySelector('#nyb button').onclick=function(){try{localStorage.setItem('vq-nyb','1')}catch(e){}"
       "document.documentElement.classList.add('nyb-off')}</script>\n")


def build(dist_xmas):
    done = []
    for root, _, files in os.walk(dist_xmas):
        for name in files:
            if not name.endswith(".html"):
                continue
            path = os.path.join(root, name)
            rel = os.path.relpath(path, dist_xmas).replace(os.sep, "/")
            if rel.startswith(SKIP):
                continue
            with open(path, encoding="utf-8", newline="") as f:
                page = f.read()
            if 'id="nyb"' in page:
                continue
            i = page.find("<body")
            j = page.find(">", i) + 1 if i >= 0 else -1
            if i < 0 or "</head>" not in page:
                raise SystemExit(f"ny_banner: no <body> / </head> in xmas/{rel}")
            page = page[:j] + "\n" + BAR + page[j:]
            page = page.replace("</head>", HEAD + "</head>", 1)
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(page)
            done.append(rel)
    return sorted(done)
