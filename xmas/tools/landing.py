"""The /xmas/ landing page in the "Classic Luxe Christmas" design (brief STEP 5). Called by seo_pages.py for the hub.

Keeps everything SEO from the old hub: URL, title, meta, canonical, OG, BreadcrumbList + FAQPage schema (built by the
same seo_pages helpers), the H1, the intro text (approved rewrite), all 20 messages and links to all 21 keyword pages.
Sections: hero (sealed-letter demo) · how it works · intro (2 lines + Read more) · popular right now · film styles · Free/Pro/Family ·
sample cards · messages · all pages · FAQ · footer, plus a sticky bottom CTA. Prices come from js/core/prices.js
(checked against the Worker by build.py); the tier features from pages/pricing.html, so both pages always agree.
Images come from public/art/luxe/ (manifest.json); a missing slot falls back to its CSS/SVG placeholder.
"""

import json
import os
import re

XMAS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(XMAS)
PUBLIC = os.path.join(XMAS, "public")
LUXE = os.path.join(PUBLIC, "art", "luxe")

# film styles: id → (name, line, tier). Order = the maker's chips (js/film/styles.js), Dinner last.
STYLES = [
    ("tree", "Ornament tree", "Each photo hangs on the tree as a glowing ornament.", "free"),
    ("garland", "Fairy-light garland", "Your photos hang from a string of warm lights.", "pro"),
    ("polaroid", "Polaroid develop", "Instant photos fade in, one by one.", "pro"),
    ("carousel", "Starlight carousel", "Photos ride a slowly turning carousel.", "pro"),
    ("stars", "Constellation of us", "Photos appear as stars joined into a constellation.", "pro"),
    ("advent", "Advent calendar", "Little doors open to show each photo.", "pro"),
    ("globe", "Snow globe", "Your photos swirl inside a snow globe.", "pro"),
    ("train", "Christmas train", "A toy train carries a photo in each carriage.", "pro"),
    ("lanterns", "Wish lanterns", "Photos rise into the night on paper lanterns.", "pro"),
    ("book", "Pop-up storybook", "Each page pops up with a photo.", "pro"),
    ("dinner", "Dinner table", "Your family name and everyone at the table.", "family"),
]
TIER_LABEL = {"free": "Free", "pro": "Pro", "family": "Family Pack"}

# "Popular right now": the six biggest keyword pages, with an honest one-line description each
POPULAR = [
    ("bible-verses/", "Short, KJV verses with the reference, ready for a card."),
    ("wishes/friends/", "Warm and funny lines for the friends who feel like family."),
    ("wishes/short/", "One-line wishes for a tag, a text or a caption."),
    ("wishes/family/", "What to write to parents, grandparents and the whole family."),
    ("wishes/christmas-and-new-year/", "Wishes that cover Christmas and the year ahead."),
    ("wishes/religious/", "Christian greetings about the birth of Jesus."),
]
# The category icon for a page (icons-categories, cut by luxe_assets.py), the same on every page that shows its tile.
def cat_part(path):
    if path.startswith("bible-verses/"):
        return "verses"
    return {"wishes/religious/": "faith", "wishes/family/": "family", "wishes/kids/": "family", "wishes/love/": "family",
            "wishes/friends/": "friends", "wishes/coworkers/": "friends", "wishes/teacher/": "friends",
            "wishes/christmas-and-new-year/": "newyear", "wishes/new-year-2027/": "newyear"}.get(path, "gift")


def cat_icon(man, path):
    """<picture> of the page's category icon (decorative), or "" before the sprite exists."""
    return pic(man, "icons-categories", part=cat_part(path), sizes="44px", w=44) or ""


# contextual links for the pages with the fewest links in (audit: coworkers, kids, love, teacher, images)
ALSO = [("wishes/coworkers/", "your coworkers"), ("wishes/kids/", "your daughter or son"), ("wishes/love/", "your wife, husband or partner"),
        ("wishes/teacher/", "a teacher"), ("wishes/images/", "a ready-made image to download")]

# sample cards: fictional AI families (labelled), each with one of the page's own messages
SAMPLES = [(2, "Priya", "velvet"), (4, "Grandpa Joe", "snowy"), (6, "The Thomas family", "goldnight")]


def _esc(v):
    import html
    return html.escape(str(v), quote=True)


def _manifest():
    p = os.path.join(LUXE, "manifest.json")
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}


def pic(man, slot, *, sizes, alt="", cls="", lazy=True, w=None, part=None, fetch=None):
    """<picture> with AVIF + WebP for a luxe slot, or None when the slot hasn't been delivered yet."""
    e = man.get(slot)
    if not e:
        return None
    ws = e["parts"][part] if part else e["w"]
    name = f"{slot}-{part}" if part else slot
    ratio = 1 if part else e["ratio"]
    base = "/xmas/art/luxe/" + name
    src = lambda ext: ", ".join(f"{base}-{x}.{ext} {x}w" for x in ws)
    big = w or ws[-1]
    attrs = (f' loading="lazy"' if lazy else "") + (f' fetchpriority="{fetch}"' if fetch else "")
    return (f'<picture{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}>'
            f'<source type="image/avif" srcset="{src("avif")}" sizes="{sizes}">'
            f'<img src="{base}-{ws[-1]}.webp" srcset="{src("webp")}" sizes="{sizes}" alt="{_esc(alt)}" '
            f'width="{big}" height="{round(big * ratio)}" decoding="async"{attrs}></picture>')


def price_grid(prices):
    """The tier cards from pages/pricing.html (one source for the features), prices filled in."""
    src = open(os.path.join(ROOT, "pages", "pricing.html"), encoding="utf-8").read()
    m = re.search(r'<div class="price-grid">.*?\n</div>', src, re.S)
    g = m.group(0)
    for k, v in {"{{PRICE_PRO}}": f"₹{prices['pro']}", "{{PRICE_FAMILY}}": f"₹{prices['family']}",
                 "{{FAMILY_CARDS}}": str(prices["familyCards"])}.items():
        g = g.replace(k, v)
    g = g.replace("<h2>", "<h3>").replace("</h2>", "</h3>")
    g = g.replace('<section class="price-card price-card-pro">',
                  '<section class="price-card price-card-pro"><span class="price-ribbon">⭐ Recommended</span>', 1)
    g = re.sub(r'<section class="price-card">(\s*<h3>Family Pack</h3>)',
               r'<section class="price-card price-card-family"><span class="price-ribbon price-ribbon--fam">Best for families</span>\1', g, 1)
    return g


def inline_css(*names):
    """The luxe CSS files, inlined (paths rewritten for /xmas/, comments and blank lines dropped)."""
    out = []
    for n in names:
        css = open(os.path.join(PUBLIC, "css", "luxe", n), encoding="utf-8").read()
        css = re.sub(r"/\*.*?\*/", "", css, flags=re.S).replace("../../", "/xmas/")
        out.append("\n".join(l.strip() for l in css.splitlines() if l.strip()))
    return "\n".join(out)


def season_attrs(esc, season, p):
    """<html> attributes read by js/core/season.js (site mode + dates, and the page's own season if it has one)."""
    a = season["auto"]
    dates = ",".join([a["christmas_from"], a["newyear_from"], a["newyear_until"]])
    return (f' data-season-mode="{esc(season["season"])}" data-season-dates="{esc(dates)}"'
            + (f' data-season-page="{esc(p["season"])}"' if p.get("season") else ""))


def head_extra(season_inline=True, hero_img=True, bg="bg-velvet-hero"):
    """season.js inlined (so the colours never flash) + preloads for the first screen (bg: the hero ground's slot)."""
    js = open(os.path.join(PUBLIC, "js", "core", "season.js"), encoding="utf-8").read()
    js = re.sub(r"/\*.*?\*/", "", js, flags=re.S).strip()
    out = (f'<script>{js}</script>\n' if season_inline else "")
    out += '<link rel="preload" href="/xmas/fonts/playfair-display-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
    out += f'<link rel="preload" href="/xmas/art/luxe/{bg}-800.avif" as="image" type="image/avif" media="(max-width: 699px)">\n'
    if hero_img:
        out += '<link rel="preload" href="/xmas/art/luxe/tex-paper-embossed-480.avif" as="image" type="image/avif" media="(max-width: 699px)">\n'
    return out


def name_banner(man, esc, make_href):
    """Mid-page "Turn this into a card for [Name]": the tagged envelope (deco-envelope) with their name on the tag,
    updated as you type; the button opens the maker with the name filled in."""
    env = pic(man, "deco-envelope", sizes="(max-width: 600px) 92vw, 460px", alt="") or '<span class="nb-env-ph"></span>'
    return f"""<section class="sec name-banner" aria-labelledby="nb-h">
<div class="nb lx-velvet">
<h2 id="nb-h">Turn this into a card for <span class="nb-name" data-nb-name>someone you love</span></h2>
<div class="nb-art" aria-hidden="true">{env}<span class="nb-tag" data-nb-tag>for Anna</span></div>
<form class="nb-form" data-nb-form action="{esc(make_href.split('?')[0])}">
<label for="nbTo">Their name</label>
<div class="nb-in"><input id="nbTo" name="to" maxlength="24" autocomplete="off" placeholder="e.g. Anna" enterkeyhint="go">
<a class="lx-btn" data-make data-nb-go href="{esc(make_href)}" rel="nofollow">Make their card</a></div>
<p class="lx-fine">Their name goes on the envelope, in lights and on the card.</p>
</form>
</div>
</section>"""


# The Christmas Eve Express (/xmas/express/): the "NEW" card on the /xmas hero and on the pages in EXPRESS_PAGES.
EXPRESS_PAGES = {"wishes/", "wishes/love/", "wishes/friends/", "wishes/family/", "wishes/christmas-and-new-year/"}


def express_promo(lazy=True):
    """A small linked card: the platform chapter's thumbnail, "NEW: The Christmas Eve Express" and one line."""
    load = ' loading="lazy"' if lazy else ""
    return ('<a class="xp-promo" href="/xmas/express/">'
            '<picture><source type="image/avif" srcset="/xmas/art/express/t-platform.avif">'
            f'<img src="/xmas/art/express/t-platform.webp" width="300" height="405" alt="" decoding="async"{load}></picture>'
            '<span class="xp-promo-t"><b><i>NEW:</i> The Christmas Eve Express</b>'
            '<span>A free 90-second train journey that delivers your letter, piece by piece.</span></span>'
            '<span class="xp-promo-go" aria-hidden="true">›</span></a>')



def family_promo(lazy=True):
    """The Family Express (/xmas/family/) card, under the Express card on the /xmas hero: the empty gold frame on the platform."""
    load = ' loading="lazy"' if lazy else ""
    return ('<a class="xp-promo" href="/xmas/family/">'
            f'<img src="/xmas/art/family/t-portrait.webp" width="300" height="400" alt="" decoding="async"{load}>'
            '<span class="xp-promo-t"><b><i>NEW:</i> Family Express</b>'
            '<span>A first-class Christmas train ride for your whole family. Part of the Family Pack.</span></span>'
            '<span class="xp-promo-go" aria-hidden="true">›</span></a>')


def maker_sheet():
    return ('<dialog class="maker" id="maker" aria-label="Christmas card maker"><div class="maker-bar"><b>Make your card</b>'
            '<button class="maker-x" type="button" aria-label="Close the card maker">✕</button></div>'
            '<iframe title="Christmas card maker" allow="clipboard-write; web-share; autoplay; fullscreen"></iframe></dialog>')


def page_end(esc, make_href, script, sheet=True):
    """Footer, sticky CTA, the maker sheet, toast and the page script (shared by landing + keyword pages).
    sheet=False: the two Make buttons are plain links (the New Year maker is not the [data-make] sheet's Pro maker)."""
    dm = " data-make" if sheet else ""
    return f"""<footer class="foot">
<p class="foot-cta"><a class="lx-btn" href="{esc(make_href)}"{dm} rel="nofollow">Make your free card</a></p>
<p><a href="/xmas/">Christmas e-cards</a> · <a href="/xmas/express/">Christmas Eve Express</a> · <a href="/xmas/family/">Family Christmas train ride</a> · <a href="/xmas/bible-verses/">Bible verses</a> · <a href="/xmas/wishes/">Christmas wishes</a> · <a href="/">vibequiz quizzes</a></p>
<p class="foot-small">Free, no sign-up. Photos stay on your phone unless you add them to your card link (then deleted after 60 days). Bible verses: King James Version (public domain). Illustrations and sample photos created with AI; the families shown are fictional.</p>
<p><a href="/pricing/">Pricing</a> · <a href="/terms/">Terms</a> · <a href="/privacy/">Privacy</a> · <a href="/refund/">Refunds</a> · <a href="/contact/">Contact</a></p>
</footer>
<div class="sticky-cta" id="stickyCta" aria-hidden="true"><a class="lx-btn lx-btn--wide lx-btn--slim" href="{esc(make_href)}"{dm} rel="nofollow" tabindex="-1">Make your free card</a></div>
{maker_sheet()}
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script type="module" src="/xmas/js/luxe/{script}"></script>
</body>
</html>
"""


def build_landing(sp, site, p, by_path, prices, season):
    """sp = the seo_pages module (head, crumbs, faq_block, acts, esc, make_href, OLD_LINK_REDIRECT)."""
    esc = sp.esc
    man = _manifest()
    fam = str(prices["familyCards"])
    intro = p["intro"].replace("{FAMILY_CARDS}", fam)
    nav, crumb_ld = sp.crumbs(site, [("Home", "/"), ("Christmas e-cards", "/xmas/")])
    faq_ld = sp.faq_block(p["faq"])[1]
    extra = head_extra(season_inline=True, hero_img=True)
    html_attrs = season_attrs(esc, season, p)
    out = [sp.head(site, title=p["title"], meta=p["meta"], path="/xmas/", og_image="/xmas/og/seo/hub.jpg", og_alt=p["h1"],
                   ld_blocks=[crumb_ld, faq_ld], css=inline_css("tokens.css", "base.css", "components.css", "landing.css"),
                   first=sp.OLD_LINK_REDIRECT, html_attrs=html_attrs, extra=extra, theme_color="#2A0710", body_open="")]

    # ── 1. hero: the sealed letter (a visual demo, not a card type) ──
    seal = pic(man, "deco-wax-seal", sizes="80px", lazy=False, cls="seal-xmas") or '<span class="seal-ph" aria-hidden="true"></span>'
    seal += pic(man, "deco-seal-star", sizes="80px", lazy=True, cls="seal-ny") or ""   # shown only in the newyear season
    pine = pic(man, "deco-pine-corner", sizes="(max-width: 600px) 62vw, 300px", cls="hero-pine", lazy=False, fetch="low") or ""
    photo = pic(man, "sample-family-1", sizes="140px", alt="A family in Christmas pyjamas laughing on the sofa", lazy=False, fetch="low")
    out.append(f"""<header class="lx-top"><a class="lx-mark" href="/">vibequiz<i>.</i></a></header>
<main>
<section class="hero lx-velvet" aria-labelledby="h1">
{pine.replace('<picture', '<picture aria-hidden="true"', 1) if pine else ''}
<div class="hero-in">
<button class="env" id="env" type="button" aria-expanded="false">
<span class="env-glow"></span><span class="env-back lx-paper"></span>
<span class="card lx-paper"><span class="lx-sample">Sample</span><span class="card-photo">{photo}<span class="card-play" aria-hidden="true"></span></span>
<span class="card-words"><small>Merry Christmas</small><b>Anna</b><span>with love from the Rao family</span></span></span>
<span class="env-pocket lx-paper"></span><span class="env-to" aria-hidden="true">for Anna</span><span class="env-flapshade"></span><span class="env-flap lx-paper"></span>
<span class="env-seal" aria-hidden="true">{seal}</span>
</button>
<p class="hero-hint">Tap the seal</p>
<h1 id="h1">{esc(p["h1"])}</h1>
<p class="hero-sub">Your photos and their name, in a short film they open like a letter.</p>
<a class="lx-btn hero-cta" id="heroCta" href="/xmas/pro/make.html" data-make>Make your free card</a>
<p class="lx-fine">Free. No sign-up, no app. Send it on WhatsApp.</p>
{express_promo()}
{family_promo()}
</div>
</section>
{nav.replace('<header class="top"><a class="logo" href="/">vibequiz<b>.</b></a></header>', '').strip()}""")

    # ── 2. how it works: three real steps (so numbered), with the phone showing a sample film ──
    icons = {n: pic(man, "icons-steps", part=n, sizes="56px") for n in ("photos", "write", "send")}
    emoji = {"photos": "🖼️", "write": "✒️", "send": "💌"}
    steps = [("photos", "Add your photos", "Up to 3 photos, each with a line about that memory."),
             ("write", "Write your message", "Pick a ready message or write your own, and type their name."),
             ("send", "Send it on WhatsApp", "They tap the link and the film plays. No app needed.")]
    phone = pic(man, "mock-phone-hand", sizes="(max-width: 600px) 86vw, 420px", alt="", cls="phone-img")
    shots = "".join(pic(man, f"sample-family-{i}", sizes="160px", alt="") or "" for i in (1, 3, 5))
    out.append(f"""<section class="sec how" aria-labelledby="how-h">
<h2 id="how-h">How it works</h2>
<div class="phone" aria-hidden="true">{phone or '<div class="phone-ph"></div>'}<div class="phone-screen"><span class="lx-sample">Sample</span><div class="reel">{shots}</div><p class="reel-name"><small>Merry Christmas</small><b>Anna</b></p></div></div>
<ol class="steps">{''.join(f'<li><span class="step-ic">{icons[k] or f"<span class=step-emoji>{emoji[k]}</span>"}</span><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div></li>' for k, t, d in steps)}</ol>
</section>
<section class="sec lede lede-fold"><div class="lede-t" id="ledeT"><p>{esc(intro)}</p></div>
<button class="lede-more" type="button" aria-expanded="false" aria-controls="ledeT">Read more</button></section>""")

    # ── 3. popular right now ──
    def count(path):
        q = by_path[path]
        n = sum(1 for it in q.get("items", []) if not (isinstance(it, dict) and "h" in it))
        return f'{n} {"verses" if q.get("kind") == "verses" else "messages"}' if n else ""
    tiles = "".join(f'<li><a class="tile lx-paper" href="/xmas/{path}"><span class="tile-ic" aria-hidden="true">{cat_icon(man, path)}</span>'
                    f'<b>{esc(by_path[path]["h1"])}</b><span>{esc(d)}</span><small>{count(path)}</small></a></li>'
                    for path, d in POPULAR)
    also = ", ".join(f'<a href="/xmas/{path}">{esc(t)}</a>' for path, t in ALSO[:-1])
    out.append(f"""<section class="sec popular" aria-labelledby="pop-h">
<h2 id="pop-h">Popular right now</h2>
<p class="sec-sub">Words to put inside your card. Copy one, or turn it into a card in one tap.</p>
<ul class="tiles">{tiles}</ul>
<p class="also">Writing to someone else? Try messages for {also}, or <a href="/xmas/{ALSO[-1][0]}">{esc(ALSO[-1][1])}</a>.</p>
</section>""")

    # ── 4. film styles: autoplay previews (animated WebP, lazy), tap to try ──
    cards = "".join(
        f'<li><a class="style" href="{esc(sp.make_href(style=sid))}" rel="nofollow"><span class="style-pv">'
        f'<img data-src="/xmas/art/film/previews-family/{sid}.webp" width="144" height="256" decoding="async" alt="{esc(name)} film style preview">'
        f'<span class="tier tier-{tier}">{TIER_LABEL[tier]}</span></span><b>{esc(name)}</b><span>{esc(line)}</span></a></li>'
        for sid, name, line, tier in STYLES)
    out.append(f"""<section class="sec styles" aria-labelledby="st-h">
<h2 id="st-h">{len(STYLES)} film styles</h2>
<p class="sec-sub">Tap a style to try it with your photos. The previews use sample photos of a fictional family.</p>
<ul class="style-row">{cards}</ul>
<noscript><style>.style-pv img {{ display: none; }}</style></noscript>
</section>""")

    # ── 5. Free vs Pro vs Family Pack (features from /pricing/, prices from prices.js) ──
    out.append(f"""<section class="sec prices" aria-labelledby="pr-h">
<h2 id="pr-h">Free, Pro or Family Pack</h2>
<p class="sec-sub">Start free. Pay once only if you want more, per card, with no subscription.</p>
{price_grid(prices)}
<p class="also"><a href="/pricing/">Full pricing and how payment works</a></p>
</section>""")

    # ── 6. sample cards (fictional families, labelled) ──
    msgs = [it for it in p["items"] if isinstance(it, str)]
    sample = "".join(
        f'<li class="sample sample-{theme}"><span class="lx-sample">Sample</span>'
        f'{pic(man, f"sample-family-{n}", sizes="(max-width: 600px) 62vw, 240px", alt="A sample card photo of a smiling family at Christmas") or ""}'
        f'<p><small>Merry Christmas</small><b>{esc(name)}</b><span>{esc(msgs[i])}</span></p></li>'
        for i, (n, name, theme) in enumerate(SAMPLES))
    out.append(f"""<section class="sec samples" aria-labelledby="sm-h">
<h2 id="sm-h">Sample cards</h2>
<p class="sec-sub">Made with sample photos of fictional families, to show what yours could look like.</p>
<ul class="sample-row">{sample}</ul>
</section>""")

    # ── 7. the hub's messages (all 20 kept: 6 shown, the rest one tap away) ──
    def msg_li(m):
        return f'<li class="msg lx-paper"><p>{esc(m)}</p>' + sp.acts(m, m, p["preset"], label="✨ Make it a card") + "</li>"
    out.append(f"""<section class="sec msgs-sec" aria-labelledby="ms-h">
<h2 id="ms-h">{esc(p.get("items_h2") or "Christmas e-card messages")}</h2>
<p class="sec-sub">Tap Copy to use one anywhere, or Make it a card to put it on your card.</p>
<ul class="msg-list">{''.join(msg_li(m) for m in msgs[:6])}</ul>
<details class="more"><summary>Show {len(msgs) - 6} more messages</summary><ul class="msg-list">{''.join(msg_li(m) for m in msgs[6:])}</ul></details>
</section>""")

    # ── 8. every keyword page (the hub's job in the site structure) ──
    groups = []
    for sec_path, label in sp.SECTIONS.items():
        kids = [q for q in by_path if q.startswith(sec_path)]
        groups.append(f'<div><h3><a href="/xmas/{sec_path}">{esc(label)}</a></h3><ul>'
                      + "".join(f'<li><a href="/xmas/{q}">{esc(by_path[q]["h1"])}</a></li>' for q in kids if q != sec_path) + "</ul></div>")
    out.append(f"""<section class="sec all" aria-labelledby="all-h">
<h2 id="all-h">All Christmas wishes and verses</h2>
<div class="all-grid">{''.join(groups)}</div>
</section>""")

    # ── 9. FAQ (same questions as the FAQPage schema) ──
    faq = "".join(f'<details{" open" if i == 0 else ""}><summary>{esc(f["q"])}</summary><p>{esc(f["a"])}</p></details>'
                  for i, f in enumerate(p["faq"]))
    out.append(f"""<section class="sec faq-sec" aria-labelledby="faq-h">
<h2 id="faq-h">Questions</h2>
<div class="faq">{faq}</div>
</section>
</main>""")
    out.append(page_end(esc, "/xmas/pro/make.html", "landing.js"))
    return "\n".join(out)

