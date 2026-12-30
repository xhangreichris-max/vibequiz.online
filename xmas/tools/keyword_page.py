"""Template B: a keyword collection page in the "Classic Luxe Christmas" design (brief STEP 3/4).

Used for pages whose data has "template": "luxe" (Bible verses first, as the template proof; the rest in the rollout).
Keeps the SEO of the old page: URL, title, meta, canonical, OG, BreadcrumbList + FAQPage schema (same helpers), the H1,
the intro, every item and every internal link. Layout:
  short top section (H1, one-line lede, Make your free card, the theme's real card as a preview)
  → the intro → sticky category chips that filter in place (plain #anchors without JS)
  → paper item cards: ✨ Make it a card · 📋 Copy · 💬 WhatsApp · 📌 Pin (+ "Share as verse card" for verses)
  → mid-page "Turn this into a card for [Name]" banner (the tagged envelope, live name)
  → FAQ → related pages as paper tiles → footer, sticky CTA, and the maker sheet (opens full-screen on any Make link).
Page data (one file per page, see xmas/_ref/HOW-TO-ADD-A-PAGE.md) can add: "lede" ({n} = the item count), "tips"
(contextual links: [anchor](path) inside a sentence, placed after the intro, after a group, or at the end), "season"
(this page only), "pin" (make_pins.py). kind "images" shows the finished card images instead of messages.
"""

import os
import re
from urllib.parse import quote

XMAS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(XMAS, "public")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def tip_html(esc, sp, by_path, t, where):
    """'Text with [anchor](wishes/teacher/) links.' → <p class="tip">…</p>; every link must be a real page."""
    out, pos = [], 0
    for m in re.finditer(r"\[([^\]]+)\]\(([^)]*)\)", t):
        if m.group(2) not in by_path:
            raise ValueError(f"tip on {where}: no page {m.group(2)!r}")
        out.append(esc(t[pos:m.start()]) + f'<a href="{esc(sp.url_path(by_path[m.group(2)]))}">{esc(m.group(1))}</a>')
        pos = m.end()
    return '<p class="tip">' + "".join(out) + esc(t[pos:]) + "</p>"


def ny_burst():
    """New Year season only (CSS shows it under data-season="newyear"): three gold firework bursts behind the top."""
    import math
    parts = []
    for cx, cy, r, rays, d in ((322, 142, 46, 14, 0), (384, 62, 26, 10, 1), (240, 106, 16, 9, 2)):
        rays_d = "".join(
            f"M{cx + math.cos(a) * r * .38:.1f} {cy + math.sin(a) * r * .38:.1f}L{cx + math.cos(a) * r:.1f} {cy + math.sin(a) * r:.1f}"
            for a in (2 * math.pi * i / rays + .2 for i in range(rays)))
        dots = "".join(f'<circle cx="{cx + math.cos(a) * r * 1.16:.1f}" cy="{cy + math.sin(a) * r * 1.16:.1f}" r="1.6"/>'
                       for a in (2 * math.pi * (i + .5) / rays + .2 for i in range(rays)))
        parts.append(f'<g class="b{d}" style="transform-origin:{cx}px {cy}px"><path d="{rays_d}"/>{dots}</g>')
    return f'<svg class="ny-burst" viewBox="0 0 400 220" aria-hidden="true" focusable="false">{"".join(parts)}</svg>'


AD_AFTER = 6   # the native ad comes after this many items


def ad_slots(esc, season, p):
    """★4 (/xmas/ads.json "wishes_end", switched at runtime): one native banner at the end of the list, before the FAQ,
    on the wishes pages only, never where the page's own data says "ads": false (kids, religious, teacher, family) and
    never on the Bible-verse pages. Returns ("", slot html); the slot carries its loader (js/core/adslots.js), so pages
    without a slot load no ad code at all."""
    if p.get("ads") is False or not p["path"].startswith("wishes/"):
        return "", ""
    return "", ('<section class="sec ad-sec"><div class="ad-slot" data-ad-slot="wishes_end" data-ad-type="native"></div>'
                '<script type="module" src="/xmas/js/core/adslots.js"></script></section>')


def build_keyword(sp, lx, site, p, by_path, verses, prices, season):
    """sp = seo_pages helpers, lx = the landing module (pic, inline_css, shared page parts)."""
    esc = sp.esc
    base = site["base_url"]
    path = sp.url_path(p)
    page_url = base + path
    man = lx._manifest()
    preset = p["preset"]
    kind = p.get("kind", "messages")

    trail = [("Home", "/"), ("Christmas e-cards", "/xmas/")]
    section = next((s for s in sp.SECTIONS if p["path"].startswith(s)), None)
    if section and p["path"] != section:
        trail.append((sp.SECTIONS[section], "/xmas/" + section))
    trail.append((p["h1"], path))
    nav, crumb_ld = sp.crumbs(site, trail)
    crumbs_html = re.search(r'<nav class="crumbs".*?</nav>', nav, re.S).group(0)
    faq_ld = sp.faq_block(p["faq"])[1]
    pin_img = f"/xmas/og/pin/{sp.og_file(p)}.jpg"
    has_pin = os.path.exists(os.path.join(PUBLIC, "og", "pin", sp.og_file(p) + ".jpg"))
    # the page's two Pinterest images (make_pins.py): the Pin buttons alternate between them
    pins = [u for u in (pin_img, f"/xmas/og/pin/{sp.og_file(p)}-2.jpg")
            if os.path.exists(os.path.join(PUBLIC, u[len("/xmas/"):].replace("/", os.sep)))] or [f"/xmas/og/seo/{sp.og_file(p)}.jpg"]
    pin_turn = [0]

    out = [sp.head(site, title=p["title"], meta=p["meta"], path=path, og_image=f"/xmas/og/seo/{sp.og_file(p)}.jpg",
                   og_alt=p["h1"], ld_blocks=[crumb_ld, faq_ld],
                   css=lx.inline_css("tokens.css", "base.css", "components.css", "keyword.css"),
                   html_attrs=lx.season_attrs(esc, season, p), extra=lx.head_extra(season_inline=True, hero_img=False, bg="bg-midnight-newyear" if p.get("season") == "newyear" else "bg-velvet-hero"),
                   theme_color="#2A0710", body_open="")]

    # ── items, grouped by the data's {h: …} headings = the categories ──
    groups, cur = [], None
    for it in p.get("items", []):
        if isinstance(it, dict) and "h" in it:
            cur = {"h": it["h"], "id": "g-" + slug(it["h"]), "items": [], "rel": it.get("rel")}
            groups.append(cur)
            continue
        if cur is None:
            cur = {"h": None, "id": "g-all", "items": [], "rel": None}
            groups.append(cur)
        cur["items"].append(it)
    n = sum(len(g["items"]) for g in groups)
    tips = {}
    for t in p.get("tips", []):
        tips.setdefault(t.get("at", "end"), []).append(tip_html(esc, sp, by_path, t["t"], p["path"]))

    # New Year season pages send every maker link to the New Year maker (/newyear/make/), with ?rel= for the message's
    # group (a {"h", "rel"} heading) or the message itself ({"t", "rel"}). Those are plain links: the [data-make] sheet
    # and its hand-off belong to the Christmas Pro maker. The New Year maker takes no ?msg / ?to, so the name banner is
    # left out there and the "Make it a card" line says what the link does. A link with no single match (and the top,
    # poster, footer and sticky buttons) opens the maker on "Everyone · Status wish" (?rel=everyone).
    ny = p.get("season") == "newyear"
    ny_href = lambda rel=None: "/newyear/make/?rel=" + (rel or "everyone")
    dm = "" if ny else " data-make"
    group_rel = {g["id"]: g.get("rel") for g in groups}

    # ── top section: H1, one-line lede, the button, and the theme's finished card as a preview ──
    make_top = ny_href() if ny else sp.make_href(theme=preset["theme"], music=preset.get("music"))
    # preset "poster" / "poster_alt" (optional) replace the theme's Christmas poster, e.g. a New Year card on a New Year page
    poster_src = "/xmas/art/wishes/" + (preset.get("poster") or f'{preset["theme"]}-poster.webp')
    poster_alt = preset.get("poster_alt") or f'{sp.THEME_NAMES[preset["theme"]]} Christmas card made with the free card maker'
    poster = (f'<img src="{esc(poster_src)}" width="360" height="640" decoding="async" '
              f'fetchpriority="high" alt="{esc(poster_alt)}">')
    out.append(f"""<header class="lx-top"><a class="lx-mark" href="/">vibequiz<i>.</i></a></header>
<main>
<section class="kw-top lx-velvet" aria-labelledby="h1">
{ny_burst()}
{crumbs_html}
<h1 id="h1">{esc(p["h1"])}</h1>
<div class="kw-row">
<p class="kw-lede">{esc((p.get("lede") or "").replace("{n}", str(n)))}</p>
<div class="kw-cta"><a class="lx-btn" id="topCta" href="{esc(make_top)}"{dm} rel="nofollow">Make your free card</a>
<p class="lx-fine">Free, no sign-up. Opens the card maker right here.</p></div>
<a class="kw-poster" href="{esc(make_top)}"{dm} rel="nofollow" aria-label="Sample card: make one like it"><span class="lx-sample">Sample</span>{poster}</a>
</div>
</section>
<section class="sec lede"><p>{esc(p["intro"])}</p>{"".join(tips.get("intro", []))}</section>""")

    noun = ("New Year messages" if p.get("season") == "newyear" else
            {"verses": "Christmas Bible verses", "quotes": "Christmas quotes"}.get(kind, "Christmas messages"))

    def item_card(it, gid):
        if kind == "verses":
            ref = it["ref"] if isinstance(it, dict) else it
            v = verses[ref]
            text, card = (v[0], v[1]) if isinstance(v, list) else (v, v)
            note = it.get("note") if isinstance(it, dict) else None
            share_text, card_msg, cite = f"{text} ({ref} KJV)", f"{card} ({ref} KJV)", ref
            vid = "v-" + slug(ref)
        elif isinstance(it, dict) and "by" not in it:
            text, note, cite = it["t"], None, None
            share_text = card_msg = it["t"]
            vid = "m-" + slug(text)[:40]
        elif isinstance(it, dict):
            author = it["by"].split(",")[0]
            text, note, cite = it["t"], None, it["by"]
            share_text, card_msg = f'{it["t"]} ({it["by"]})', f'{it["t"]} ({author})'
            vid = "q-" + slug(text)[:40]
        else:
            text, note, cite = it, None, None
            share_text = card_msg = it
            vid = "m-" + slug(text)[:40]
        if len(card_msg) > sp.MAX_MSG:
            raise ValueError(f"card message over {sp.MAX_MSG} chars: {card_msg!r}")
        make = (ny_href((it.get("rel") if isinstance(it, dict) else None) or group_rel.get(gid)) if ny else
                sp.make_href(to=preset.get("to"), msg=card_msg, theme=preset["theme"], music=preset.get("music")))
        wa = "https://wa.me/?text=" + quote(f"{share_text}\n\n{page_url}")
        pin = ("https://www.pinterest.com/pin/create/button/?url=" + quote(f"{page_url}#{vid}", safe="")
               + "&media=" + quote(base + pins[pin_turn[0] % len(pins)], safe="")
               + "&description=" + quote(share_text, safe=""))
        pin_turn[0] += 1
        ref_html = ""
        if kind == "verses":
            ref_html = (f'<p class="ref"><cite>{esc(cite)}</cite> <span>KJV</span>'
                        f'<button class="vimg" type="button" data-vimg data-text="{esc(text)}" data-ref="{esc(cite)} (KJV)">Share as verse card</button></p>')
        elif cite:
            ref_html = f'<p class="ref"><cite>{esc(cite)}</cite></p>'
        tag = "blockquote" if cite else "div"
        return (f'<li class="item lx-paper" id="{vid}" data-g="{gid}"><{tag} class="item-t"><p>{esc(text)}</p></{tag}>{ref_html}'
                + (f'<p class="item-note">{esc(note)}</p>' if note else "")
                + f'<div class="item-acts"><a class="btn sm gold" href="{esc(make)}"{dm} rel="nofollow">✨ Make it a card</a>'
                f'<button class="ic" type="button" data-copy="{esc(share_text)}"><span aria-hidden="true">📋</span>Copy</button>'
                f'<a class="ic" href="{esc(wa)}" target="_blank" rel="noopener nofollow"><span aria-hidden="true">💬</span>WhatsApp</a>'
                f'<a class="ic" href="{esc(pin)}" target="_blank" rel="noopener nofollow"><span aria-hidden="true">📌</span>Pin</a></div></li>')

    banner = "" if ny else lx.name_banner(man, esc, sp.make_href(theme=preset["theme"], music=preset.get("music")))
    ad_native, ad_banner = ad_slots(esc, season, p)
    shown = [0]   # items written so far (the native ad goes after AD_AFTER of them)

    def cards(its, gid):
        html = []
        for it in its:
            html.append(item_card(it, gid))
            shown[0] += 1
            if ad_native and shown[0] == AD_AFTER:
                html.append(f'<li class="ad-li">{ad_native}</li>')
        return "".join(html)
    if kind == "images":
        out.append(images_section(sp, esc, page_url))
        if ad_native:
            out.append(f'<section class="sec">{ad_native}</section>')
        out.append(banner)
    else:
        named = [g for g in groups if g["h"]]
        chips = "".join(f'<li><a class="chip" href="#{g["id"]}" data-g="{g["id"]}">{esc(g["h"])}</a></li>' for g in named)
        out.append(f"""<section class="sec items-sec" aria-labelledby="items-h">
<h2 id="items-h">{esc(p.get("items_h2") or f"{n} {noun}")}</h2>
<p class="sec-sub">{"Make it a card opens the New Year card maker with the right person already picked. Copy, WhatsApp and Pin share the words as they are." if ny else "Make it a card puts it on your card in one tap. Copy, WhatsApp and Pin share the words as they are."}</p>
</section>""" + (f"""
<nav class="chips" aria-label="Categories"><ul><li><a class="chip" href="#items-h" data-g="all" aria-current="true">All {n}</a></li>{chips}</ul></nav>""" if len(named) >= 2 else ""))
        # one section per group; a flat list is split in two so the name banner sits mid-list
        if len(groups) == 1 and not groups[0]["h"]:
            g = groups[0]
            k = min(8, max(3, len(g["items"]) // 3))
            parts = [(g, g["items"][:k], True), (g, g["items"][k:], False)]
            banner_after = 0
        else:
            parts = [(g, g["items"], True) for g in groups]
            banner_after = 0 if len(groups) > 2 else len(groups) - 1
        for i, (g, its, first) in enumerate(parts):
            if not its:
                continue
            attrs = f' id="{g["id"]}" data-grp="{g["id"]}"' if first else f' data-grp="{g["id"]}"'
            out.append(f'<section class="sec grp"{attrs}>'
                       + (f'<h3 class="grp-h">{esc(g["h"])} <small>{len(its)}</small></h3>' if g["h"] and first else "")
                       + '<ul class="items">' + cards(its, g["id"]) + "</ul>"
                       + "".join(tips.get(i, [])) + "</section>")
            if i == banner_after:
                out.append(banner)
    if tips.get("end"):
        out.append('<section class="sec tips-end">' + "".join(tips["end"]) + "</section>")

    if ad_banner:   # the 300×250 banner, right before the FAQ
        out.append(ad_banner)

    # ── the Christmas Eve Express card, on the wishes pages it suits ──
    if p["path"] in lx.EXPRESS_PAGES:
        out.append(f'<section class="sec xp-promo-sec">{lx.express_promo()}</section>')

    # ── FAQ (same questions as the schema) ──
    faq = "".join(f'<details{" open" if i == 0 else ""}><summary>{esc(f["q"])}</summary><p>{esc(f["a"])}</p></details>'
                  for i, f in enumerate(p["faq"]))
    out.append(f'<section class="sec faq-sec" aria-labelledby="faq-h"><h2 id="faq-h">Questions</h2><div class="faq">{faq}</div></section>')

    # ── related pages: paper tiles for up to 6, every other link kept as text (nothing the old page linked is lost) ──
    if p["path"] in sp.SECTIONS:
        kids = [q for q in by_path if q.startswith(p["path"]) and q != p["path"]]
        rel_all = list(dict.fromkeys(kids + [""] + [s for s in sp.SECTIONS if s != p["path"]] + p["related"]))
    else:
        rel_all = list(dict.fromkeys(p["related"] + [""]))
    rel_all = [r for r in rel_all if r in by_path and r != p["path"]]
    with_blurb = [r for r in rel_all if by_path[r].get("blurb") and r != ""]
    if p["path"] in sp.SECTIONS:   # a section hub: all of its own pages as tiles, then others up to 6
        own = [r for r in with_blurb if r.startswith(p["path"])]
        tiles = own + [r for r in with_blurb if r not in own][:max(0, 6 - len(own))]
    else:
        tiles = with_blurb[:6]
    rest = [r for r in rel_all if r not in tiles]

    def count(q):
        e = by_path[q]
        c = sum(1 for it in e.get("items", []) if not (isinstance(it, dict) and "h" in it))
        if e.get("kind") == "images":
            return f"{len(sp.WISH_IMAGES)} images"
        word = {"verses": "verses", "quotes": "quotes"}.get(e.get("kind"), "messages")
        return f"{c} {word}" if c else ""
    tiles_html = "".join(f'<li><a class="tile lx-paper" href="{esc(sp.url_path(by_path[r]))}"><span class="tile-ic" aria-hidden="true">{lx.cat_icon(man, r)}</span><b>{esc(by_path[r]["h1"])}</b>'
                         f'<span>{esc(by_path[r]["blurb"])}</span><small>{count(r)}</small></a></li>' for r in tiles)
    rest_html = ", ".join(f'<a href="{esc(sp.url_path(by_path[r]))}">{esc(by_path[r]["h1"] if r else "Free animated Christmas e-cards")}</a>' for r in rest)
    out.append(f"""<section class="sec related" aria-labelledby="rel-h">
<h2 id="rel-h">{esc("More " + sp.SECTIONS[p["path"]]) if p["path"] in sp.SECTIONS else "Related pages"}</h2>
<ul class="tiles">{tiles_html}</ul>
{f'<p class="also">Also: {rest_html}.</p>' if rest_html else ''}
</section>
</main>""")
    out.append(lx.page_end(esc, make_top, "keyword.js", sheet=not ny))
    return path, "\n".join(out)


def images_section(sp, esc, page_url):
    """kind "images": the 5 themes as finished card images (same files, names and alt text as the old page), as paper
    cards with ✨ Put your name on it · ⬇️ Download (1080×1920) · ⬇️ Square (1200×1200) · 📌 Pin."""
    site = page_url.split("/xmas/")[0]
    lis = []
    for theme, name, alt in sp.WISH_IMAGES:
        src = f"/xmas/art/wishes/{theme}"
        pin = ("https://www.pinterest.com/pin/create/button/?url=" + quote(f"{page_url}#img-{theme}", safe="")
               + "&media=" + quote(f"{site}{src}-square.jpg", safe="") + "&description=" + quote(alt, safe=""))
        lis.append(
            f'<li class="item lx-paper img-item" id="img-{theme}"><figure>'
            f'<img src="{src}-preview.webp" width="540" height="960" loading="lazy" decoding="async" alt="{esc(alt)}">'
            f'<figcaption><h3>{esc(name)}</h3></figcaption></figure>'
            f'<div class="img-acts"><a class="btn sm gold" href="{esc(sp.make_href(theme=theme))}" data-make rel="nofollow">✨ Put your name on it</a>'
            f'<a class="ic" href="{src}.webp" download="merry-christmas-{theme}-1080x1920.webp"><span aria-hidden="true">⬇️</span>Tall</a>'
            f'<a class="ic" href="{src}-square.jpg" download="merry-christmas-{theme}-square.jpg"><span aria-hidden="true">⬇️</span>Square</a>'
            f'<a class="ic" href="{esc(pin)}" target="_blank" rel="noopener nofollow"><span aria-hidden="true">📌</span>Pin</a></div></li>')
    return (f"""<section class="sec items-sec" aria-labelledby="items-h">
<h2 id="items-h">{len(sp.WISH_IMAGES)} Christmas wishes images to download</h2>
<p class="sec-sub">Tall images (1080×1920) fit a phone screen and WhatsApp status; square images (1200×1200) fit Instagram and Facebook posts.</p>
</section>
<section class="sec grp"><ul class="items imgs">{"".join(lis)}</ul></section>""")
