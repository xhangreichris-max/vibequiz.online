"""Static SEO pages for /xmas/ (stdlib only: build.py runs this on CI). Keyword map: xmas/SEO-KEYWORD-MAP.md (v2).

Reads xmas/data/pages.json + xmas/data/verses.json and writes dist/xmas/<path>index.html for 22 pages:
  /xmas/ (hub) · /xmas/bible-verses/ + 7 · /xmas/wishes/ + 12 (incl. /xmas/wishes/images/)

All main text is in the HTML (CSS inlined). js/seo.js only adds Copy buttons and the lazy tool iframe.
Every message/verse has [Copy] + [Make this card] (make.html?to=&msg=&theme=&music=).
OG images: tools/make_seo_og.py (Pillow). Wishes images: lab/wish-images.html + tools/render_wish_images.mjs.
Returns [(absolute url, lastmod)] for the sitemap.
"""

import html
import json
import os
from datetime import date
from urllib.parse import urlencode

HERE = os.path.dirname(os.path.abspath(__file__))
XMAS = os.path.dirname(HERE)
DATA = os.path.join(XMAS, "data")
PUBLIC = os.path.join(XMAS, "public")

THEME_NAMES = {"velvet": "Velvet Plaid", "goldnight": "Gold Night", "snowy": "Snowy Silver", "kraft": "Kraft", "nativity": "Nativity"}
MAX_MSG = 160   # js/core/payload.js PRO_MAX_MSG

SECTIONS = {"bible-verses/": "Christmas Bible verses", "wishes/": "Christmas wishes"}

# /xmas/wishes/images/: the 5 themes as finished card images (rendered by lab/wish-images.html)
WISH_IMAGES = [
    ("velvet", "Velvet Plaid", "Merry Christmas wishes image: a cream card with a red and green plaid border, a gold wreath and a church painting"),
    ("goldnight", "Gold Night", "Christmas greetings image: a midnight-blue card with gold stars, a golden wreath and gold Merry Christmas lettering"),
    ("snowy", "Snowy Silver", "Merry Christmas wishes image with snowflakes, a silver wreath and a snowy church scene"),
    ("kraft", "Kraft", "Christmas wishes image on kraft paper with dried oranges, cinnamon and a twig wreath"),
    ("nativity", "Nativity", "Religious Christmas greetings image with a nativity glow, candles and a golden wreath"),
]


# Hub only, first thing in <head>: /xmas/ used to be the window-card sender. Send anything card-shaped to the
# page that opens it: #p3.… → pro/ (Pro card), #<v1/v2 payload> → c/ (window card; base64url of "1\n…" or "2\n…"),
# ?to=/?from= (old sender prefill) → window.html. Card links themselves were always /xmas/c/<w>/# and /xmas/pro/#.
OLD_LINK_REDIRECT = r"""<script>(function(){var h=location.hash,q=location.search,t=null;
if(/^#p3\.[A-Za-z0-9_-]{8,}$/.test(h))t='pro/'+h;
else if(/^#[A-Za-z0-9_-]{8,}$/.test(h)){try{var d=atob(h.slice(1).replace(/-/g,'+').replace(/_/g,'/'));if(/^[12]\n/.test(d))t='c/'+h;}catch(e){}}
else if(/[?&](to|from)=/.test(q))t='window.html'+q+h;
if(t)location.replace('/xmas/'+t);})();</script>
"""


def esc(v):
    return html.escape(str(v), quote=True)


def jld(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def make_href(**params):
    q = {k: v for k, v in params.items() if v}
    return "/xmas/pro/make.html" + ("?" + urlencode(q) if q else "")


def url_path(p):
    return "/xmas/" + p["path"]


def og_file(p):
    return "hub" if not p["path"] else p["path"].strip("/").replace("/", "-")


# --------------------------------------------------------------------------
# shared page parts
# --------------------------------------------------------------------------

def head(site, *, title, meta, path, og_image, og_alt, ld_blocks, css, first="", html_attrs="", extra="",
         theme_color="#120807", body_open='<div class="wrap">'):
    base = site["base_url"]
    url = base + path
    img = base + og_image
    lds = "\n".join(f'<script type="application/ld+json">{jld(b)}</script>' for b in ld_blocks)
    return f"""<!doctype html>
<html lang="en"{html_attrs}>
<head>
<meta charset="utf-8">
{first}<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{esc(title)}</title>
<meta name="description" content="{esc(meta)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="{esc(url)}">
<meta name="theme-color" content="{theme_color}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="vibequiz">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(meta)}">
<meta property="og:url" content="{esc(url)}">
<meta property="og:image" content="{esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{esc(og_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(meta)}">
<meta name="twitter:image" content="{esc(img)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
{extra}<style>{css}</style>
{lds}
</head>
<body>
{body_open}
"""


def crumbs(site, trail):
    """trail: [(name, path)], last = current page → (nav html, BreadcrumbList)."""
    items, lis = [], []
    for i, (name, path) in enumerate(trail, start=1):
        items.append({"@type": "ListItem", "position": i, "name": name, "item": site["base_url"] + path})
        lis.append(f'<li aria-current="page">{esc(name)}</li>' if i == len(trail) else f'<li><a href="{esc(path)}">{esc(name)}</a></li>')
    nav = ('<header class="top"><a class="logo" href="/">vibequiz<b>.</b></a></header>\n'
           f'<nav class="crumbs" aria-label="Breadcrumb"><ol>{"".join(lis)}</ol></nav>')
    return nav, {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": items}


def faq_block(faq):
    body = '<div class="faq">' + "".join(f'<div><h3>{esc(i["q"])}</h3><p>{esc(i["a"])}</p></div>' for i in faq) + "</div>"
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": i["q"], "acceptedAnswer": {"@type": "Answer", "text": i["a"]}} for i in faq]}
    return body, ld


def tool_box(preset):
    theme = preset["theme"]
    src = make_href(to=preset.get("to"), theme=theme, music=preset.get("music"))
    # static poster (the finished card in this page's theme, <= 60 KB); the ~1 MB maker loads only on tap or
    # when the visitor scrolls it into view (js/seo.js)
    return (f'<div class="tool" data-src="{esc(src)}" data-title="Christmas card maker">'
            f'<div class="poster"><img src="/xmas/art/wishes/{esc(theme)}-poster.webp" width="360" height="640" '
            f'alt="{esc(THEME_NAMES[theme])} Christmas card" decoding="async" fetchpriority="low">'
            f'<button class="btn gold poster-go" type="button">▶ Make your free card</button>'
            f'<p>Free, no app, under a minute.</p></div></div>')


def acts(copy_text, card_msg, preset, label="🎄 Make this card"):
    if len(card_msg) > MAX_MSG:
        raise ValueError(f"card message over {MAX_MSG} chars: {card_msg!r}")
    href = make_href(to=preset.get("to"), msg=card_msg, theme=preset["theme"], music=preset.get("music"))
    return (f'<div class="acts"><button class="btn sm" type="button" data-copy="{esc(copy_text)}">📋 Copy</button>'
            f'<a class="btn sm gold" href="{esc(href)}" rel="nofollow">{label}</a></div>')


def items_html(p, verses):
    """Messages / verses / quotes, with {h: ...} group headings → (html, count)."""
    kind, preset = p.get("kind", "messages"), p["preset"]
    out, cur, n = [], [], 0

    def flush():
        if cur:
            out.append('<ol class="msgs">\n' + "\n".join(cur) + "\n</ol>")
            cur.clear()

    for it in p["items"]:
        if isinstance(it, dict) and "h" in it:
            flush()
            out.append(f'<h3 class="grp">{esc(it["h"])}</h3>')
            continue
        n += 1
        if kind == "verses":
            ref = it["ref"] if isinstance(it, dict) else it
            v = verses[ref]
            text, card = (v[0], v[1]) if isinstance(v, list) else (v, v)
            note = f'<p class="note">{esc(it["note"])}</p>' if isinstance(it, dict) and it.get("note") else ""
            cur.append(f'<li><blockquote class="m">{esc(text)}</blockquote><p class="ref">{esc(ref)} (KJV)</p>{note}'
                       + acts(f"{text} ({ref} KJV)", f"{card} ({ref} KJV)", preset) + "</li>")
        elif isinstance(it, dict):   # quote with a source
            author = it["by"].split(",")[0]
            cur.append(f'<li><blockquote class="m">{esc(it["t"])}</blockquote><p class="ref">{esc(it["by"])}</p>'
                       + acts(f'{it["t"]} ({it["by"]})', f'{it["t"]} ({author})', preset) + "</li>")
        else:
            cur.append(f'<li><p class="m">{esc(it)}</p>' + acts(it, it, preset) + "</li>")
    flush()
    return "\n".join(out), n


def images_html():
    out = ['<div class="imgs">']
    for theme, name, alt in WISH_IMAGES:
        base = f"/xmas/art/wishes/{theme}"
        out.append(
            f'<figure><img src="{base}-preview.webp" width="540" height="960" loading="lazy" decoding="async" alt="{esc(alt)}">'
            f'<figcaption><h3>{esc(name)}</h3><div class="acts">'
            f'<a class="btn sm" href="{base}.webp" download="merry-christmas-{theme}-1080x1920.webp">⬇️ Download (1080×1920)</a>'
            f'<a class="btn sm" href="{base}-square.jpg" download="merry-christmas-{theme}-square.jpg">⬇️ Square (1200×1200)</a>'
            f'<a class="btn sm gold" href="{esc(make_href(theme=theme))}" rel="nofollow">✏️ Put your name on it</a>'
            f"</div></figcaption></figure>")
    out.append("</div>")
    return "\n".join(out)


def links_list(paths, by_path):
    paths = list(dict.fromkeys(paths))   # no duplicates, order kept
    return '<ul class="rel">' + "".join(
        f'<li><a href="{esc(url_path(by_path[r]))}">{esc(by_path[r]["h1"])}</a></li>' for r in paths) + "</ul>"


def foot():
    return """<footer class="foot">
<p><a href="/xmas/">Christmas e-cards</a> · <a href="/xmas/bible-verses/">Bible verses</a> · <a href="/xmas/wishes/">Christmas wishes</a> · <a href="/">vibequiz quizzes</a></p>
<p>Free, no sign-up. Photos stay on your phone unless you add them to your card link (then deleted after 60 days). Bible verses: King James Version (public domain). Illustrations created with AI.</p>
<p><a href="/pricing/">Pricing</a> · <a href="/terms/">Terms</a> · <a href="/privacy/">Privacy</a> · <a href="/refund/">Refunds</a> · <a href="/contact/">Contact</a></p>
</footer>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script type="module" src="/xmas/js/seo.js"></script>
</body>
</html>
"""


# --------------------------------------------------------------------------
# one page
# --------------------------------------------------------------------------

def build_page(site, css, p, by_path, verses):
    path = url_path(p)
    trail = [("Home", "/"), ("Christmas e-cards", "/xmas/")]
    section = next((s for s in SECTIONS if p["path"].startswith(s)), None)
    if section and p["path"] != section:
        trail.append((SECTIONS[section], "/xmas/" + section))
    if p["path"]:
        trail.append((p["h1"], path))
    nav, crumb_ld = crumbs(site, trail)
    faq_html, faq_ld = faq_block(p["faq"])
    out = [head(site, title=p["title"], meta=p["meta"], path=path, og_image=f"/xmas/og/seo/{og_file(p)}.jpg",
                og_alt=p["h1"], ld_blocks=[crumb_ld, faq_ld], css=css,
                first="" if p["path"] else OLD_LINK_REDIRECT), nav, "<main>",
           f"<h1>{esc(p['h1'])}</h1>", f'<p class="intro">{esc(p["intro"])}</p>', tool_box(p["preset"])]

    if p.get("kind") == "images":
        out.append("<h2>5 Christmas wishes images to download</h2>")
        out.append('<p class="note">Tall images fit a phone screen and WhatsApp status; square images fit Instagram and Facebook posts.</p>')
        out.append(images_html())
    else:
        body, n = items_html(p, verses)
        noun = {"verses": "Christmas Bible verses", "quotes": "Christmas quotes"}.get(p.get("kind"), "Christmas messages")
        out.append(f"<h2>{esc(p.get('items_h2') or f'{n} {noun}')}</h2>")
        out.append('<p class="note">Tap Copy to use it anywhere, or Make this card to put it on the card.</p>')
        out.append(body)

    # section navigation: the hub lists both sections; a section page lists all its pages
    if not p["path"]:
        for s, label in SECTIONS.items():
            kids = [q for q in by_path if q.startswith(s)]
            out.append(f"<h2>{esc(label)}</h2>")
            out.append(links_list(kids, by_path))
    elif p["path"] in SECTIONS:
        kids = [q for q in by_path if q.startswith(p["path"]) and q != p["path"]]
        out.append(f"<h2>More {esc(SECTIONS[p['path']])}</h2>")
        out.append(links_list(kids, by_path))

    out.append("<h2>Questions</h2>")
    out.append(faq_html)
    if p["path"] and p["path"] not in SECTIONS:
        out.append("<h2>Related pages</h2>")
        out.append(links_list([""] + p["related"], by_path))
    elif p["path"] in SECTIONS:
        other = [s for s in SECTIONS if s != p["path"]]
        out.append("<h2>Related pages</h2>")
        out.append(links_list([""] + other + [r for r in p["related"] if not r.startswith(p["path"])], by_path))
    out.append("</main>")
    out.append(foot())
    return path, "".join(x if x.endswith("\n") else x + "\n" for x in out)


def _landing():
    """xmas/tools/landing.py (the redesigned /xmas/), loaded next to this file."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("landing", os.path.join(HERE, "landing.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _page_file(rel):
    with open(os.path.join(DATA, rel), encoding="utf-8") as f:
        return {k: v for k, v in json.load(f).items() if not k.startswith("_")}


def _module(name):
    import importlib.util
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_pages():
    """Every page, in site order: data/pages.json (an entry {"path", "file"} is read from xmas/data/<file>), then any
    xmas/data/pages/*.json whose path isn't listed: a NEW page (adding a page = adding one file + building).
    Shared by the build, make_seo_og.py and make_pins.py."""
    with open(os.path.join(DATA, "pages.json"), encoding="utf-8") as f:
        pages = json.load(f)["pages"]
    listed = {p["path"] for p in pages}
    pages = [_page_file(p["file"]) if "file" in p else p for p in pages]
    pdir = os.path.join(DATA, "pages")
    for fn in sorted(os.listdir(pdir)) if os.path.isdir(pdir) else []:
        if fn.endswith(".json"):
            q = _page_file("pages/" + fn)
            if q["path"] not in listed:
                pages.append(q)
    return pages


def build(dist_xmas, site, prices=None):
    """prices: build.read_prices() ({pro, family, familyCards}, already checked against the Worker)."""
    import types
    landing = _landing()
    keyword = _module("keyword_page")
    with open(os.path.join(DATA, "site.json"), encoding="utf-8") as f:
        season = json.load(f)
    pages = load_pages()
    with open(os.path.join(DATA, "verses.json"), encoding="utf-8") as f:
        verses = {k: v for k, v in json.load(f).items() if not k.startswith("_")}
    with open(os.path.join(PUBLIC, "css", "seo.css"), encoding="utf-8") as f:
        css = " ".join(line.strip() for line in f if line.strip() and not line.strip().startswith("/*"))

    by_path = {p["path"]: p for p in pages}
    urls = []
    for p in pages:
        if len(p["title"]) > 60:
            print(f"  WARNING: xmas {p['path']}: title {len(p['title'])} > 60")
        if len(p["meta"]) > 155:
            print(f"  WARNING: xmas {p['path']}: meta {len(p['meta'])} > 155")
        sp = types.SimpleNamespace(**globals())
        if p["path"] == "":
            path, text = "/xmas/", landing.build_landing(sp, site, p, by_path, prices, season)
        elif p.get("template") == "luxe":
            path, text = keyword.build_keyword(sp, landing, site, p, by_path, verses, prices, season)
        else:
            path, text = build_page(site, css, p, by_path, verses)
        out = os.path.join(dist_xmas, p["path"], "index.html")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        urls.append(path)
    today = date.today().isoformat()
    return [(site["base_url"] + u, today) for u in urls]
