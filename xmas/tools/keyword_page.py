"""Template B: a keyword collection page in the "Classic Luxe Christmas" design (brief STEP 3/4).

Used for pages whose data has "template": "luxe" (Bible verses first, as the template proof; the rest in the rollout).
Keeps the SEO of the old page: URL, title, meta, canonical, OG, BreadcrumbList + FAQPage schema (same helpers), the H1,
the intro, every item and every internal link. Layout:
  short top section (H1, one-line lede, Make your free card, the theme's real card as a preview)
  → the intro → sticky category chips that filter in place (plain #anchors without JS)
  → paper item cards: ✨ Make it a card · 📋 Copy · 💬 WhatsApp · 📌 Pin (+ "Share as verse card" for verses)
  → mid-page "Turn this into a card for [Name]" banner (the tagged envelope, live name)
  → FAQ → related pages as paper tiles → footer, sticky CTA, and the maker sheet (opens full-screen on any Make link).
"""

import os
import re
from urllib.parse import quote

XMAS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(XMAS, "public")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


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

    out = [sp.head(site, title=p["title"], meta=p["meta"], path=path, og_image=f"/xmas/og/seo/{sp.og_file(p)}.jpg",
                   og_alt=p["h1"], ld_blocks=[crumb_ld, faq_ld],
                   css=lx.inline_css("tokens.css", "base.css", "components.css", "keyword.css"),
                   html_attrs=lx.season_attrs(esc, season, p), extra=lx.head_extra(season_inline=True, hero_img=False),
                   theme_color="#2A0710", body_open="")]

    # ── top section: H1, one-line lede, the button, and the theme's finished card as a preview ──
    make_top = sp.make_href(theme=preset["theme"], music=preset.get("music"))
    poster = (f'<img src="/xmas/art/wishes/{esc(preset["theme"])}-poster.webp" width="360" height="640" decoding="async" '
              f'fetchpriority="high" alt="{esc(sp.THEME_NAMES[preset["theme"]])} Christmas card made with the free card maker">')
    out.append(f"""<header class="lx-top"><a class="lx-mark" href="/">vibequiz<i>.</i></a></header>
<main>
<section class="kw-top lx-velvet" aria-labelledby="h1">
{crumbs_html}
<h1 id="h1">{esc(p["h1"])}</h1>
<div class="kw-row">
<p class="kw-lede">{esc(p.get("lede") or "")}</p>
<div class="kw-cta"><a class="lx-btn" id="topCta" href="{esc(make_top)}" data-make rel="nofollow">Make your free card</a>
<p class="lx-fine">Free, no sign-up. Opens the card maker right here.</p></div>
<a class="kw-poster" href="{esc(make_top)}" data-make rel="nofollow" aria-label="Make a card like this one"><span class="lx-sample">Sample</span>{poster}</a>
</div>
</section>
<section class="sec lede"><p>{esc(p["intro"])}</p></section>""")

    # ── items, grouped by the data's {h: …} headings = the categories ──
    groups, cur = [], None
    for it in p["items"]:
        if isinstance(it, dict) and "h" in it:
            cur = {"h": it["h"], "id": "g-" + slug(it["h"]), "items": []}
            groups.append(cur)
            continue
        if cur is None:
            cur = {"h": None, "id": "g-all", "items": []}
            groups.append(cur)
        cur["items"].append(it)
    n = sum(len(g["items"]) for g in groups)
    noun = {"verses": "Christmas Bible verses", "quotes": "Christmas quotes"}.get(kind, "Christmas messages")

    def item_card(it, gid):
        if kind == "verses":
            ref = it["ref"] if isinstance(it, dict) else it
            v = verses[ref]
            text, card = (v[0], v[1]) if isinstance(v, list) else (v, v)
            note = it.get("note") if isinstance(it, dict) else None
            share_text, card_msg, cite = f"{text} ({ref} KJV)", f"{card} ({ref} KJV)", ref
            vid = "v-" + slug(ref)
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
        make = sp.make_href(to=preset.get("to"), msg=card_msg, theme=preset["theme"], music=preset.get("music"))
        wa = "https://wa.me/?text=" + quote(f"{share_text}\n\n{page_url}")
        pin = ("https://www.pinterest.com/pin/create/button/?url=" + quote(f"{page_url}#{vid}", safe="")
               + "&media=" + quote(base + (pin_img if has_pin else f"/xmas/og/seo/{sp.og_file(p)}.jpg"), safe="")
               + "&description=" + quote(share_text, safe=""))
        ref_html = ""
        if kind == "verses":
            ref_html = (f'<p class="ref"><cite>{esc(cite)}</cite> <span>KJV</span>'
                        f'<button class="vimg" type="button" data-vimg data-text="{esc(text)}" data-ref="{esc(cite)} (KJV)">Share as verse card</button></p>')
        elif cite:
            ref_html = f'<p class="ref"><cite>{esc(cite)}</cite></p>'
        tag = "blockquote" if cite else "div"
        return (f'<li class="item lx-paper" id="{vid}" data-g="{gid}"><{tag} class="item-t"><p>{esc(text)}</p></{tag}>{ref_html}'
                + (f'<p class="item-note">{esc(note)}</p>' if note else "")
                + f'<div class="item-acts"><a class="btn sm gold" href="{esc(make)}" data-make rel="nofollow">✨ Make it a card</a>'
                f'<button class="ic" type="button" data-copy="{esc(share_text)}"><span aria-hidden="true">📋</span>Copy</button>'
                f'<a class="ic" href="{esc(wa)}" target="_blank" rel="noopener nofollow"><span aria-hidden="true">💬</span>WhatsApp</a>'
                f'<a class="ic" href="{esc(pin)}" target="_blank" rel="noopener nofollow"><span aria-hidden="true">📌</span>Pin</a></div></li>')

    chips = "".join(f'<li><a class="chip" href="#{g["id"]}" data-g="{g["id"]}">{esc(g["h"])}</a></li>' for g in groups if g["h"])
    out.append(f"""<section class="sec items-sec" aria-labelledby="items-h">
<h2 id="items-h">{esc(p.get("items_h2") or f"{n} {noun}")}</h2>
<p class="sec-sub">Make it a card puts it on your card in one tap. Copy, WhatsApp and Pin share the words as they are.</p>
</section>
<nav class="chips" aria-label="Categories"><ul><li><a class="chip" href="#items-h" data-g="all" aria-current="true">All {n}</a></li>{chips}</ul></nav>""")

    banner_at = 1 if len(groups) > 2 else len(groups)
    for gi, g in enumerate(groups):
        out.append(f'<section class="sec grp" id="{g["id"]}" data-grp="{g["id"]}">'
                   + (f'<h3 class="grp-h">{esc(g["h"])} <small>{len(g["items"])}</small></h3>' if g["h"] else "")
                   + '<ul class="items">' + "".join(item_card(it, g["id"]) for it in g["items"]) + "</ul></section>")
        if gi == banner_at - 1:
            out.append(lx.name_banner(man, esc, sp.make_href(theme=preset["theme"], music=preset.get("music"))))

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
    tiles = [r for r in rel_all if by_path[r].get("blurb") and r != ""][:6]
    rest = [r for r in rel_all if r not in tiles]

    def count(q):
        e = by_path[q]
        c = sum(1 for it in e.get("items", []) if not (isinstance(it, dict) and "h" in it))
        return f'{c} {"verses" if e.get("kind") == "verses" else "messages"}' if c else ""
    tiles_html = "".join(f'<li><a class="tile lx-paper" href="{esc(sp.url_path(by_path[r]))}"><b>{esc(by_path[r]["h1"])}</b>'
                         f'<span>{esc(by_path[r]["blurb"])}</span><small>{count(r)}</small></a></li>' for r in tiles)
    rest_html = ", ".join(f'<a href="{esc(sp.url_path(by_path[r]))}">{esc(by_path[r]["h1"] if r else "Free animated Christmas e-cards")}</a>' for r in rest)
    out.append(f"""<section class="sec related" aria-labelledby="rel-h">
<h2 id="rel-h">{esc("More " + sp.SECTIONS[p["path"]]) if p["path"] in sp.SECTIONS else "Related pages"}</h2>
<ul class="tiles">{tiles_html}</ul>
{f'<p class="also">Also: {rest_html}.</p>' if rest_html else ''}
</section>
</main>""")
    out.append(lx.page_end(esc, make_top, "keyword.js"))
    return path, "\n".join(out)
