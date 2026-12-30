#!/usr/bin/env python3
"""Static site builder for vibequiz.online.

Reads quizzes-config.json, renders each quiz page from template.html and the
homepage from template_index.html, then emits sitemap.xml and robots.txt.
Everything is written into dist/. Stdlib only — no dependencies required to
run this script.
"""

import html
import json
import os
import re
import shutil
import sys
from datetime import date

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "dist")


def esc(value):
    return html.escape(str(value), quote=True)


# Article/FAQ body text is authored in quizzes-config.json, not user input,
# and as of Phase 6a can contain a small number of hand-written <a href="...">
# contextual links. Escape everything except those specific pre-built anchor
# tags, so the links survive as real <a> elements instead of being escaped
# into visible "&lt;a href..." text.
_LINK_RE = re.compile(r'<a href="[^"]*">[^<]*</a>')


def esc_with_links(value):
    text = str(value)
    parts = []
    last = 0
    for m in _LINK_RE.finditer(text):
        parts.append(esc(text[last:m.start()]))
        parts.append(m.group(0))
        last = m.end()
    parts.append(esc(text[last:]))
    return "".join(parts)


def load_config():
    with open(os.path.join(ROOT, "quizzes-config.json"), "r", encoding="utf-8") as f:
        return json.load(f)


def read_template(name):
    with open(os.path.join(ROOT, name), "r", encoding="utf-8") as f:
        return f.read()


def fill(template, tokens):
    out = template
    for key, value in tokens.items():
        placeholder = "{{" + key + "}}"
        if placeholder not in out:
            raise ValueError(f"template missing placeholder {placeholder}")
        out = out.replace(placeholder, value)
    remaining = [seg for seg in out.split("{{")[1:] if "}}" in seg]
    if remaining:
        leftover = remaining[0].split("}}")[0]
        raise ValueError("unsubstituted placeholder left in output: {{" + leftover + "}}")
    return out


# --------------------------------------------------------------------------
# Section renderers (pre-rendered raw HTML, crawlable with JS disabled)
# --------------------------------------------------------------------------

def render_article(article, pull_quote=None):
    # Section headings are real H2s — they're the actual content headings
    # and need that semantic weight for search. "About This Quiz" is a
    # section label, not a heading, so it's a small styled span instead of
    # competing with the real H2s below it.
    parts = ['<span class="article-kicker">About This Quiz</span>']
    parts.append('<div class="article-grid">')
    for i, section in enumerate(article, start=1):
        number = f"{i:02d}"
        paragraphs = [p for p in section["body"].split("\n\n") if p.strip()]
        parts.append('<section class="article-section">')
        parts.append(f'<span class="section-number">{number}</span>')
        parts.append('<div class="section-body">')
        parts.append(f"<h2>{esc(section['heading'])}</h2>")
        for para in paragraphs:
            parts.append(f"<p>{esc_with_links(para)}</p>")
        parts.append("</div>")
        parts.append("</section>")
        if i == 2 and pull_quote:
            parts.append(f'<blockquote class="pull-quote" aria-hidden="true">{esc(pull_quote)}</blockquote>')
    parts.append("</div>")
    return "\n".join(parts)


def render_all_results(results):
    parts = []
    for rid, result in results.items():
        parts.append('<div class="all-results-item">')
        parts.append(f"<h3>{esc(result['name'])}</h3>")
        parts.append(f'<p class="all-results-verdict">{esc(result["verdict"])}</p>')
        parts.append(f'<p id="ar-desc-{esc(rid)}">{esc(result["description"])}</p>')
        parts.append("</div>")
    return "\n".join(parts)


def render_faq(faq):
    parts = []
    for i, item in enumerate(faq, start=1):
        number = f"{i:02d}"
        parts.append('<div class="faq-item">')
        parts.append(f'<h3><span class="faq-number">{number}</span>{esc(item["question"])}</h3>')
        parts.append(f"<p>{esc_with_links(item['answer'])}</p>")
        parts.append("</div>")
    return "\n".join(parts)


# --------------------------------------------------------------------------
# JSON-LD
# --------------------------------------------------------------------------

def build_quiz_json_ld(quiz, canonical_url):
    faq_entities = [
        {
            "@type": "Question",
            "name": item["question"],
            "acceptedAnswer": {"@type": "Answer", "text": item["answer"]},
        }
        for item in quiz["faq"]
    ]
    graph = [
        {
            "@type": "Quiz",
            "name": quiz["title"],
            "description": quiz["meta_description"],
            "url": canonical_url,
            "about": quiz["h1"],
        },
        {
            "@type": "FAQPage",
            "mainEntity": faq_entities,
        },
    ]
    return json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)


def build_site_json_ld(site):
    return json.dumps(
        {"@context": "https://schema.org", "@type": "WebSite", "name": site["name"], "url": site["base_url"]},
        ensure_ascii=False,
    )


# --------------------------------------------------------------------------
# Quiz-data JSON (slim — questions/weights + result palette/signals/
# fragments/verdict. Full descriptions are deliberately excluded; the
# interactive result screen reads full description text out of the
# pre-rendered #all-results section at runtime instead of duplicating it here)
# --------------------------------------------------------------------------

def build_quiz_data(quiz):
    slim_results = {}
    for rid, result in quiz["results"].items():
        slim_results[rid] = {
            "name": result["name"],
            "emoji": result["emoji"],
            "palette": result["palette"],
            "signals": result["signals"],
            "fragments": result["fragments"],
            "verdict": result["verdict"],
        }
    return json.dumps(
        {"slug": quiz["slug"], "questions": quiz["questions"], "results": slim_results},
        ensure_ascii=False,
    )


# --------------------------------------------------------------------------
# Footer links (same 5, every page)
# --------------------------------------------------------------------------

FOOTER_LABELS = {
    "aesthetic-quiz": "Aesthetic",
    "aesthetic-quiz-clothing": "Clothing",
    "what-food-am-i": "Food",
    "what-bird-am-i": "Bird",
    "what-dessert-am-i": "Dessert",
}


def render_footer_links(quizzes):
    parts = []
    for quiz in quizzes:
        label = FOOTER_LABELS.get(quiz["slug"], quiz["card_title"])
        parts.append(f'<a href="/{esc(quiz["slug"])}/index.html">{esc(label)}</a>')
    parts.append('<a href="/xmas/">Free Christmas e-cards</a>')   # every quiz page links the /xmas hub
    return "\n".join(parts)


def render_nav(quizzes, current_slug):
    parts = ['<nav class="site-nav" aria-label="All quizzes">']
    for quiz in quizzes:
        label = FOOTER_LABELS.get(quiz["slug"], quiz["card_title"])
        if quiz["slug"] == current_slug:
            parts.append(f'<span class="site-nav-current" aria-current="page">{esc(label)}</span>')
        else:
            parts.append(f'<a href="/{esc(quiz["slug"])}/index.html">{esc(label)}</a>')
    parts.append("</nav>")
    return "\n".join(parts)


# --------------------------------------------------------------------------
# Homepage cards
# --------------------------------------------------------------------------

def render_flagship_card(quiz):
    subtitle = f"{quiz['results_label']} · {len(quiz['questions'])} questions"
    return (
        f'<a href="/{esc(quiz["slug"])}/index.html" class="flagship-card">'
        f'<div class="quiz-title">{esc(quiz["card_title"])}</div>'
        f'<div class="quiz-subtitle">{esc(subtitle)}</div>'
        f'<div class="quiz-cta">TAKE THE QUIZ →</div>'
        f"</a>"
    )


def render_secondary_card(quiz):
    # CSS attr() can't resolve arbitrary attribute values into a color
    # property in any current browser (verified empirically — border-left-color
    # computed to black, not the theme color, with both plain attr(data-theme)
    # and typed attr(data-theme color)). Inline style is the reliable path;
    # data-theme is kept alongside it for future JS/debugging hooks.
    subtitle = f"{quiz['results_label']} · {len(quiz['questions'])} questions"
    theme = esc(quiz["theme_color"])
    return (
        f'<a href="/{esc(quiz["slug"])}/index.html" class="secondary-card" '
        f'data-theme="{theme}" style="border-left: 3px solid {theme};">'
        f'<div class="quiz-title">{esc(quiz["card_title"])}</div>'
        f'<div class="quiz-subtitle">{esc(subtitle)}</div>'
        f"</a>"
    )


# --------------------------------------------------------------------------
# Page builders
# --------------------------------------------------------------------------

def build_quiz_page(quiz, all_quizzes, site, footer_links_html, template):
    canonical = f"{site['base_url']}/{quiz['slug']}/"
    tokens = {
        "NAV_HTML": render_nav(all_quizzes, quiz["slug"]),
        "PAGE_TITLE": esc(quiz["title"]),
        "META_DESCRIPTION": esc(quiz["meta_description"]),
        "CANONICAL_URL": esc(canonical),
        "OG_TITLE": esc(quiz["title"]),
        "OG_DESCRIPTION": esc(quiz["meta_description"]),
        "OG_URL": esc(canonical),
        "JSON_LD": build_quiz_json_ld(quiz, canonical),
        "H1": esc(quiz["h1"]),
        "INTRO": esc(quiz["intro"]),
        "SLUG": esc(quiz["slug"]),
        "ALL_RESULTS_HTML": render_all_results(quiz["results"]),
        "ARTICLE_HTML": render_article(quiz["article"], quiz.get("pull_quote")),
        "FAQ_HTML": render_faq(quiz["faq"]),
        "QUIZ_DATA_JSON": build_quiz_data(quiz),
        "FOOTER_LINKS": footer_links_html,
    }
    html_out = fill(template, tokens)

    if len(quiz["title"]) >= 60:
        print(f"  WARNING: title >= 60 chars for {quiz['slug']}")
    if len(quiz["meta_description"]) >= 160:
        print(f"  WARNING: meta_description >= 160 chars for {quiz['slug']}")

    page_dir = os.path.join(DIST, quiz["slug"])
    os.makedirs(page_dir, exist_ok=True)
    with open(os.path.join(page_dir, "index.html"), "w", encoding="utf-8") as f:
        f.write(html_out)


def build_homepage(quizzes, site, homepage_content, footer_links_html, template):
    flagship = next(q for q in quizzes if q.get("flagship"))
    secondary = [q for q in quizzes if not q.get("flagship")]

    canonical = f"{site['base_url']}/"
    title = f"{site['name']} — {site['tagline']}"
    meta_description = "Take a quiz, find your aesthetic. Cottagecore, dark academia, y2k, and more — find out what you actually are."

    tokens = {
        "PAGE_TITLE": esc(title),
        "META_DESCRIPTION": esc(meta_description),
        "CANONICAL_URL": esc(canonical),
        "OG_TITLE": esc(title),
        "OG_DESCRIPTION": esc(meta_description),
        "OG_URL": esc(canonical),
        "JSON_LD": build_site_json_ld(site),
        "NAV_HTML": render_nav(quizzes, None),
        "FLAGSHIP_CARD_HTML": render_flagship_card(flagship),
        "SECONDARY_CARDS_HTML": "\n".join(render_secondary_card(q) for q in secondary),
        "HOMEPAGE_CONTENT": '<div class="homepage-content">' + homepage_content + "</div>",
        "FOOTER_LINKS": footer_links_html,
    }
    html_out = fill(template, tokens)

    with open(os.path.join(DIST, "index.html"), "w", encoding="utf-8") as f:
        f.write(html_out)


def build_404(quizzes, site, footer_links_html, template):
    flagship = next(q for q in quizzes if q.get("flagship"))
    secondary = [q for q in quizzes if not q.get("flagship")]

    canonical = f"{site['base_url']}/404.html"
    title = "Page Not Found — vibequiz"
    meta_description = "This page doesn't exist, but our quizzes do."

    tokens = {
        "PAGE_TITLE": esc(title),
        "META_DESCRIPTION": esc(meta_description),
        "CANONICAL_URL": esc(canonical),
        "OG_TITLE": esc(title),
        "OG_DESCRIPTION": esc(meta_description),
        "OG_URL": esc(canonical),
        "NAV_HTML": render_nav(quizzes, None),
        "FLAGSHIP_CARD_HTML": render_flagship_card(flagship),
        "SECONDARY_CARDS_HTML": "\n".join(render_secondary_card(q) for q in secondary),
        "FOOTER_LINKS": footer_links_html,
    }
    html_out = fill(template, tokens)

    with open(os.path.join(DIST, "404.html"), "w", encoding="utf-8") as f:
        f.write(html_out)


# --------------------------------------------------------------------------
# Policy pages (/pricing/, /terms/, /privacy/, /refund/, /contact/): pages/<slug>.html
# Each file starts with <!-- title: … --> <!-- description: … --> <!-- h1: … --> and then the body HTML.
# --------------------------------------------------------------------------

PAGE_SLUGS = ["pricing", "terms", "privacy", "refund", "contact"]


def read_prices():
    """The prices, checked. The Worker's config (worker/src/prices.js: INR + USD in paise / cents, FAMILY_CARDS) is what is
    charged; the frontend fallback (xmas/public/js/core/prices.js: the INR prices + familyCards) must match it, or the
    build stops. Read-only on the Worker. → {pro, family, familyCards (INR, whole rupees), usd_pro, usd_family, usd_per_card
    (formatted "$1.99")}"""
    with open(os.path.join(ROOT, "xmas", "public", "js", "core", "prices.js"), encoding="utf-8") as f:
        js = f.read()
    with open(os.path.join(ROOT, "worker", "src", "prices.js"), encoding="utf-8") as f:
        worker = f.read()
    num = lambda pat, text, what: int(re.search(pat, text).group(1)) if re.search(pat, text) else sys.exit(f"build: can't read {what}")
    front = {k: num(rf"\b{k}:\s*(\d+)", js, f"{k} in prices.js") for k in ("pro", "family", "familyCards")}
    cur = {}
    for c in ("INR", "USD"):
        m = re.search(rf"\b{c}:\s*\{{[^}}]*\}}", worker)
        if not m:
            sys.exit(f"build: can't read the {c} prices in worker/src/prices.js")
        cur[c] = {k: num(rf"\b{k}:\s*(\d+)", m.group(0), f"the Worker's {c} {k}") for k in ("pro", "family")}
    cards = num(r"FAMILY_CARDS\s*=\s*(\d+)", worker, "the Worker's FAMILY_CARDS")
    real = {"pro": cur["INR"]["pro"] // 100, "family": cur["INR"]["family"] // 100, "familyCards": cards}
    if cur["INR"]["pro"] % 100 or cur["INR"]["family"] % 100:
        sys.exit("build: the INR prices in worker/src/prices.js must be whole rupees")
    if front != real:
        sys.exit(f"build: xmas/public/js/core/prices.js {front} differs from the Worker's INR prices {real}. Fix prices.js.")
    if not all(100 <= v <= 100000 for v in cur["USD"].values()):
        sys.exit(f"build: the USD prices in worker/src/prices.js look wrong {cur['USD']} (cents, at least 100)")
    usd = lambda cents: f"${cents // 100}.{cents % 100:02d}"
    inr = lambda paise: f"₹{paise // 100}" + (f".{paise % 100:02d}" if paise % 100 else "")
    return {**front, "usd_pro": usd(cur["USD"]["pro"]), "usd_family": usd(cur["USD"]["family"]),
            "usd_per_card": usd(round(cur["USD"]["family"] / cards)), "inr_per_card": inr(round(cur["INR"]["family"] / cards))}


def build_pages(quizzes, site, footer_links_html, template):
    """→ [(url, lastmod)] for the sitemap."""
    today = date.today().isoformat()
    urls = []
    prices = read_prices()
    price_tokens = {"{{PRICE_PRO}}": f"₹{prices['pro']}", "{{PRICE_FAMILY}}": f"₹{prices['family']}",
                    "{{FAMILY_CARDS}}": str(prices["familyCards"]), "{{USD_PRO}}": prices["usd_pro"],
                    "{{USD_FAMILY}}": prices["usd_family"], "{{USD_PER_CARD}}": prices["usd_per_card"],
                    "{{INR_PER_CARD}}": prices["inr_per_card"]}
    for slug in PAGE_SLUGS:
        with open(os.path.join(ROOT, "pages", slug + ".html"), "r", encoding="utf-8") as f:
            src = f.read()
        for k, v in price_tokens.items():
            src = src.replace(k, v)
        meta = dict(re.findall(r"<!--\s*(title|description|h1):\s*(.*?)\s*-->", src))
        body = re.sub(r"<!--\s*(title|description|h1):.*?-->\n?", "", src).strip()
        for k in ("title", "description", "h1"):
            if not meta.get(k):
                raise ValueError(f"pages/{slug}.html: missing <!-- {k}: … -->")
        canonical = f"{site['base_url']}/{slug}/"
        tokens = {
            "PAGE_TITLE": esc(meta["title"]),
            "META_DESCRIPTION": esc(meta["description"]),
            "CANONICAL_URL": esc(canonical),
            "OG_TITLE": esc(meta["title"]),
            "OG_DESCRIPTION": esc(meta["description"]),
            "OG_URL": esc(canonical),
            "NAV_HTML": render_nav(quizzes, None),
            "H1": esc(meta["h1"]),
            "BODY_HTML": body,
            "FOOTER_LINKS": footer_links_html,
        }
        out_dir = os.path.join(DIST, slug)
        os.makedirs(out_dir, exist_ok=True)
        with open(os.path.join(out_dir, "index.html"), "w", encoding="utf-8") as f:
            f.write(fill(template, tokens))
        urls.append((canonical, today))
    return urls


# --------------------------------------------------------------------------
# Sitemap / robots
# --------------------------------------------------------------------------

def build_sitemap(quizzes, site, extra=()):
    """extra: [(url, lastmod)] appended after the quiz entries (the xmas SEO pages)."""
    today = date.today().isoformat()
    urls = [site["base_url"] + "/"] + [f"{site['base_url']}/{q['slug']}/" for q in quizzes]
    entries = "\n".join(
        [f"  <url><loc>{esc(u)}</loc><lastmod>{today}</lastmod></url>" for u in urls]
        + [f"  <url><loc>{esc(u)}</loc><lastmod>{esc(m)}</lastmod></url>" for u, m in extra]
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</urlset>\n"
    )
    with open(os.path.join(DIST, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(xml)


def build_robots(site):
    content = "User-agent: *\nAllow: /\n\nSitemap: " + site["base_url"] + "/sitemap.xml\n"
    with open(os.path.join(DIST, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(content)


def build_cname(site):
    domain = site["base_url"].split("//", 1)[-1]
    with open(os.path.join(DIST, "CNAME"), "w", encoding="utf-8", newline="\n") as f:
        f.write(domain + "\n")


# --------------------------------------------------------------------------
# Analytics (Google Analytics 4, analytics.json + analytics.js)
# --------------------------------------------------------------------------

# noindex pages that anyone can open and that hold no card: these are counted. Every other noindex page is a private card
# link (or the ad frame) and is not, so a new receiver page stays out by itself as long as it is noindex.
ANALYTICS_NOINDEX_OK = {"404.html", "xmas/window.html", "xmas/pro/make.html"}


def tag_analytics():
    """Adds analytics.js to every public page in dist/. No Measurement ID in analytics.json = no page is touched."""
    with open(os.path.join(ROOT, "analytics.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    ga4_id = cfg.get("ga4_id", "").strip()
    if not ga4_id:
        print("  analytics: off (no ga4_id in analytics.json)")
        return
    if not re.fullmatch(r"G-[A-Z0-9]{6,14}", ga4_id):
        sys.exit(f"build: ga4_id {ga4_id!r} in analytics.json is not a Measurement ID (G-…)")
    ask = "1" if cfg.get("consent_bar", True) else "0"
    shutil.copy(os.path.join(ROOT, "analytics.js"), os.path.join(DIST, "analytics.js"))
    tagged, private = 0, []
    for root, _, files in os.walk(DIST):
        for name in files:
            if not name.endswith(".html"):
                continue
            path = os.path.join(root, name)
            rel = os.path.relpath(path, DIST).replace(os.sep, "/")
            with open(path, encoding="utf-8", newline="") as f:
                page = f.read()
            noindex = re.search(r'<meta name="robots" content="[^"]*noindex', page)
            if re.search(r"(^|/)(c|ride|ads)/", rel) or (noindex and rel not in ANALYTICS_NOINDEX_OK):
                private.append(rel)
                continue
            if "</head>" not in page:
                sys.exit(f"build: no </head> in {rel}, can't add analytics")
            # data-page: the fixed address that is reported, so nothing in the visitor's address bar is
            url = "/" + (rel[:-len("index.html")] if name == "index.html" else rel)
            tag = f'<script defer src="/analytics.js" data-id="{ga4_id}" data-page="{esc(url)}" data-ask="{ask}"></script>\n'
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(page.replace("</head>", tag + "</head>", 1))
            tagged += 1
    print(f"  analytics: {ga4_id} on {tagged} public pages, not on {len(private)} private ones")


# --------------------------------------------------------------------------
# Main
# --------------------------------------------------------------------------

def main():
    if os.path.exists(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST, exist_ok=True)

    config = load_config()
    site = config["site"]
    quizzes = config["quizzes"]

    quiz_template = read_template("template.html")
    index_template = read_template("template_index.html")
    notfound_template = read_template("template_404.html")
    page_template = read_template("template_page.html")

    footer_links_html = render_footer_links(quizzes)

    for quiz in quizzes:
        build_quiz_page(quiz, quizzes, site, footer_links_html, quiz_template)
        print(f"  built /{quiz['slug']}/")

    build_homepage(quizzes, site, config["homepage_content"], footer_links_html, index_template)
    print("  built /")

    build_404(quizzes, site, footer_links_html, notfound_template)
    print("  built /404.html")

    page_urls = build_pages(quizzes, site, footer_links_html, page_template)
    print(f"  built {len(page_urls)} policy pages")

    build_robots(site)
    build_cname(site)

    shutil.copy(os.path.join(ROOT, "style.css"), os.path.join(DIST, "style.css"))
    shutil.copy(os.path.join(ROOT, "quiz-engine.js"), os.path.join(DIST, "quiz-engine.js"))
    # Dev-time fallback so the site works with `python build.py` alone, no
    # node/terser required. CI overwrites this with a real minified build
    # (see .github/workflows/deploy.yml, Phase 7).
    shutil.copy(os.path.join(ROOT, "quiz-engine.js"), os.path.join(DIST, "quiz-engine.min.js"))

    static_assets = [
        "favicon.svg",
        "favicon-32.png",
        "favicon-16.png",
        "apple-touch-icon.png",
        "icon-192.png",
        "icon-512.png",
        "og-image.png",
        "site.webmanifest",
    ]
    for asset in static_assets:
        src = os.path.join(ROOT, asset)
        if not os.path.exists(src):
            print(f"  WARNING: missing asset {asset}, not copied to dist/")
            continue
        shutil.copy(src, os.path.join(DIST, asset))

    # Window Card: copy the static xmas/public/ folder to dist/xmas/ as-is.
    xmas_src = os.path.join(ROOT, "xmas", "public")
    if os.path.isdir(xmas_src):
        # Redesign images: xmas/_ref/assets/*.png → public/art/luxe/*.avif/.webp (local only; the deploy has no
        # Pillow and no _ref/, so it skips this and copies the committed files). See xmas/data/assets.json.
        import importlib.util
        spec = importlib.util.spec_from_file_location("luxe_assets", os.path.join(ROOT, "xmas", "tools", "luxe_assets.py"))
        luxe = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(luxe)
        luxe.build()
        # The Christmas Eve Express paintings: xmas/_ref/express/src/*.png → public/art/express/ (same local-only rule)
        spec = importlib.util.spec_from_file_location("express_assets", os.path.join(ROOT, "xmas", "tools", "express_assets.py"))
        express_assets = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(express_assets)
        express_assets.build()
        shutil.copytree(xmas_src, os.path.join(DIST, "xmas"),
                        ignore=shutil.ignore_patterns(".gitkeep", "lab"))

    # Xmas SEO pages (hub, clusters, names) from xmas/data/*.json, see xmas/tools/seo_pages.py.
    xmas_urls = []
    if os.path.isdir(xmas_src):
        import importlib.util
        spec = importlib.util.spec_from_file_location("seo_pages", os.path.join(ROOT, "xmas", "tools", "seo_pages.py"))
        seo_pages = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(seo_pages)
        xmas_urls = seo_pages.build(os.path.join(DIST, "xmas"), site, prices=read_prices())
        print(f"  built {len(xmas_urls)} xmas SEO pages")
        spec = importlib.util.spec_from_file_location("express_pages", os.path.join(ROOT, "xmas", "tools", "express_pages.py"))
        express_pages = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(express_pages)
        xmas_urls += express_pages.build(os.path.join(DIST, "xmas"), site, seo_pages)
        spec = importlib.util.spec_from_file_location("family_pages", os.path.join(ROOT, "xmas", "tools", "family_pages.py"))
        family_pages = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(family_pages)
        xmas_urls += family_pages.build(os.path.join(DIST, "xmas"), site, seo_pages, read_prices())
        # the slim "Christmas is over → New Year cards" banner, on the free /xmas/ pages (not Pro, paid, receivers)
        spec = importlib.util.spec_from_file_location("ny_banner", os.path.join(ROOT, "xmas", "tools", "ny_banner.py"))
        ny_banner = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(ny_banner)
        print(f"  New Year banner on {len(ny_banner.build(os.path.join(DIST, 'xmas')))} /xmas/ pages")

    # New Year 2027 cards: copy newyear/public/ to dist/newyear/ (tools/ and the reference demos stay out), then
    # newyear/tools/pages.py fills the gallery grid. See newyear/public/cards/cards.json.
    ny_urls = []
    ny_src = os.path.join(ROOT, "newyear", "public")
    if os.path.isdir(ny_src):
        import importlib.util
        shutil.copytree(ny_src, os.path.join(DIST, "newyear"), ignore=shutil.ignore_patterns(".gitkeep"))
        spec = importlib.util.spec_from_file_location("ny_pages", os.path.join(ROOT, "newyear", "tools", "pages.py"))
        ny_pages = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(ny_pages)
        with open(os.path.join(ROOT, "xmas", "data", "site.json"), encoding="utf-8") as f:
            ny_smartlink = json.load(f).get("newyear_smartlink", "")
        ny_urls = ny_pages.build(os.path.join(DIST, "newyear"), site, ny_smartlink)
        print(f"  built {len(ny_urls)} New Year pages")

    build_sitemap(quizzes, site, page_urls + xmas_urls + ny_urls)
    tag_analytics()      # last: every page exists by now

    print(f"\nBuild complete: {len(quizzes)} quiz pages + homepage written to {DIST}")


if __name__ == "__main__":
    main()
