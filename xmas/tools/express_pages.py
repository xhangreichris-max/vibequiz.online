"""The Christmas Eve Express pages in dist/ (build.py calls build() after the xmas SEO pages).

- express/index.html: the maker (indexed, in the sitemap), built here on the Classic Luxe parts (seo_pages.head, crumbs,
  FAQ schema; landing.inline_css + season). Title and meta approved by the user (21 Dec 2026).
- express/ride/index.html (copied from public/): fills {{EXPRESS_SMARTLINK}} from xmas/data/site.json. The ONE approved
  sponsored slot (user, 21 Dec 2026): shown only when "express_ad" is "on" and "express_smartlink" is an https link;
  otherwise empty (the page then hides the kiosk). It is a plain link: no ad script anywhere.
Returns [(url, lastmod)] for the sitemap.
"""
import json
import os
import re
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # xmas/
PUBLIC = os.path.join(ROOT, "public")

TITLE = "The Christmas Eve Express: a free Christmas story letter | Vibequiz"
META = ("Send someone a 90-second Christmas train journey with their name on the ticket, your letter in 4 pieces "
        "and up to 3 photos. Free, no sign-up.")
PATH = "/xmas/express/"

# the story's chapters, as the receiver sees them (thumbnails: public/art/express/t-*.avif)
CHAPTERS = [
    ("I", "platform", "Platform 25", "They strike midnight on the station clock and punch a golden ticket with their name on it."),
    ("II", "coach", "The Memory Car", "They light the lamp and wipe the frost off the window to find your first photo."),
    ("III", "dining", "The Dining Car", "A table is reserved in their name. They light the candle and raise a toast."),
    ("IV", "tunnel", "The Tunnel", "They carry a lantern through the dark, and your words light up the walls."),
    ("V", "viaduct", "The Viaduct", "High over the valley they wish on the moon, and their name lights up in gold."),
    ("VI", "mailcar", "The Mail Car", "The four torn pieces join into your letter, and they press the wax seal."),
    ("VII", "arrival", "Arrival", "The station board spells their name, with your message waiting on the platform."),
]

# "Want more? Pro video styles": 3 looping Pro film clips (art/film/clips/, rendered by tools/film_previews.mjs out=clips,
# fictional AI sample families, so each is labelled Sample), each opening the Pro maker on that style
PRO_CLIPS = [
    ("globe", "Snow globe", "Your photos swirl inside a snow globe."),
    ("carousel", "Starlight carousel", "Your photos ride a slowly turning carousel."),
    ("train", "Christmas train", "A toy train carries a photo in each carriage."),
]

FAQ = [
    {"q": "Is the Christmas Eve Express free?",
     "a": "Yes. It is free, with no sign-up and no app. You get a link to send on WhatsApp or anywhere else."},
    {"q": "How long is the journey?",
     "a": "About a minute and a half. They tap through seven short chapters and collect your letter in four pieces. A Skip link takes them straight to the letter."},
    {"q": "Can I write my own letter?",
     "a": "Yes. Pick Partner, Friend or Family to start from a ready letter, then change any of the four pieces (up to 120 characters each)."},
    {"q": "Where do my photos go?",
     "a": "Up to 3 photos appear in the train window, on the tunnel wall and on the arrival platform. They are uploaded only when you get your link, and deleted after 60 days. Without photos the journey still works."},
    {"q": "Does it work on any phone?",
     "a": "It opens in the phone's browser (Chrome, Safari and others), with no app. Turn the sound on for the music box and the train."},
]


def smartlink(site):
    url = str(site.get("express_smartlink") or "").strip()
    if site.get("express_ad") != "on" or not re.fullmatch(r"https://[^\s\"'<>{}]+", url):
        return ""
    return url.replace("&", "&amp;")


def pic(name, *, alt="", sizes=None, cls="", lazy=True, fetch=None):
    man = json.load(open(os.path.join(PUBLIC, "art", "express", "manifest.json"), encoding="utf-8"))
    m = man[name]
    a = [f'width="{m["w"]}" height="{m["h"]}"', 'decoding="async"']
    if lazy:
        a.append('loading="lazy"')
    if fetch:
        a.append(f'fetchpriority="{fetch}"')
    c = f' class="{cls}"' if cls else ""
    return (f'<picture{c}><source type="image/avif" srcset="/xmas/art/express/{name}.avif">'
            f'<img src="/xmas/art/express/{name}.webp" alt="{alt}" {" ".join(a)}></picture>')


def build_maker(sp, site, season):
    esc = sp.esc
    lx = sp._landing()
    nav, crumb_ld = sp.crumbs(site, [("Home", "/"), ("Christmas e-cards", "/xmas/"), ("The Christmas Eve Express", PATH)])
    crumbs_html = re.search(r'<nav class="crumbs".*?</nav>', nav, re.S).group(0)
    faq_html, faq_ld = sp.faq_block(FAQ)
    howto_ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": "The Christmas Eve Express",
                "url": site["base_url"] + PATH, "applicationCategory": "LifestyleApplication", "operatingSystem": "Any (web browser)",
                "offers": {"@type": "Offer", "price": "0", "priceCurrency": "INR"},
                "description": META}
    css = lx.inline_css("tokens.css", "base.css", "components.css")
    own = open(os.path.join(PUBLIC, "css", "express-maker.css"), encoding="utf-8").read()
    own = re.sub(r"/\*.*?\*/", "", own, flags=re.S).replace("../fonts/", "/xmas/fonts/")
    css += "\n" + "\n".join(l.strip() for l in own.splitlines() if l.strip())
    season_js = re.sub(r"/\*.*?\*/", "", open(os.path.join(PUBLIC, "js", "core", "season.js"), encoding="utf-8").read(), flags=re.S).strip()
    extra = (f"<script>{season_js}</script>\n"
             '<link rel="preload" href="/xmas/art/express/hero.avif" as="image" type="image/avif" fetchpriority="high">\n'
             '<link rel="preload" href="/xmas/fonts/great-vibes-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
             '<link rel="preload" href="/xmas/fonts/cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>\n')
    out = [sp.head(site, title=TITLE, meta=META, path=PATH, og_image="/xmas/og/express.jpg",
                   og_alt="A golden ticket for the Christmas Eve Express", ld_blocks=[crumb_ld, faq_ld, howto_ld],
                   css=css, html_attrs=lx.season_attrs(esc, season, {}), extra=extra, theme_color="#030409", body_open="")]

    chapters = "".join(
        f'<li>{pic("t-" + img, sizes="(max-width: 760px) 46vw, 220px")}<b>Chapter {n}</b><h3>{esc(t)}</h3><p>{esc(d)}</p></li>'
        for n, img, t, d in CHAPTERS)
    pieces = [("Piece 1", "tucked into the seat"), ("Piece 2", "under the napkin"), ("Piece 3", "glowing in the tunnel"),
              ("Piece 4", "from the mail car, and the last words they read")]
    clips = "".join(
        f'<li><a href="/xmas/pro/make.html?style={sid}" data-pro-link data-style="{sid}">'
        f'<span class="xp-clip"><img data-src="/xmas/art/film/clips/{sid}.webp" width="270" height="480" loading="lazy" decoding="async" '
        f'alt="{esc(name)}: a sample Christmas film made with the Pro card maker"><span class="lx-sample">Sample</span></span>'
        f'<b>{esc(name)}</b><span>{esc(line)}</span></a></li>' for sid, name, line in PRO_CLIPS)
    piece_html = "".join(
        f'<div class="xp-piece"><label for="l{i}"><span>{esc(a)} · {esc(b)}</span><i id="c{i}">0 / 120</i></label>'
        f'<textarea id="l{i}" maxlength="120" rows="2" autocomplete="off"></textarea></div>' for i, (a, b) in enumerate(pieces))

    out.append(f"""<header class="lx-top"><a class="lx-mark" href="/">vibequiz<i>.</i></a></header>
<main>
<section class="xp-hero" aria-labelledby="h1">
{pic("hero", alt="", lazy=False, fetch="high")}
<div class="xp-title"><h1 id="h1">The Christmas Eve <span>Express</span></h1><p class="xp-tag">A CHRISTMAS STORY LETTER</p></div>
<div class="xp-hero-low">
<span class="xp-new">New · free</span>
<p class="xp-sub">Book someone a seat on a 90-second night train. They collect your letter in four torn pieces and arrive to their name on the station board.</p>
<a class="lx-btn" href="#book">Book their seat</a>
<p class="lx-fine">Free. No sign-up, no app. Send it on WhatsApp.</p>
</div>
</section>
<div class="xp-sec">{crumbs_html}</div>

<section class="xp-sec" aria-labelledby="ch-h">
<h2 id="ch-h">Seven chapters, one letter</h2>
<p class="xp-lead">They tap through the journey on their phone. Each chapter hides something to do and, along the way, a piece of your letter.</p>
<ol class="xp-chapters">{chapters}</ol>
</section>

<section class="xp-sec" id="book" aria-labelledby="book-h">
<h2 id="book-h">Book their seat</h2>
<p class="xp-lead">Their name goes on the ticket, the dining card and the station board. Your letter comes in four pieces.</p>
<form class="xp-form lx-paper" id="xpForm" novalidate>
<div id="xpEdit">
<p class="xp-err" id="xpErr" role="alert" hidden></p>
<fieldset><legend>Names</legend>
<div class="xp-names">
<div class="xp-field"><label for="to">Their name</label><input type="text" id="to" maxlength="16" autocomplete="off" placeholder="e.g. Aanya" enterkeyhint="next"></div>
<div class="xp-field"><label for="from">Your name</label><input type="text" id="from" maxlength="16" autocomplete="off" placeholder="e.g. Chris" enterkeyhint="next"></div>
</div></fieldset>
<fieldset><legend>Who is it for?</legend>
<div class="xp-tones" role="radiogroup">
<label><input type="radio" name="tn" value="p" checked><span>Partner</span></label>
<label><input type="radio" name="tn" value="f"><span>Friend</span></label>
<label><input type="radio" name="tn" value="m"><span>Family</span></label>
</div>
<p class="xp-hint">Each fills in a ready letter. Change any piece you like.</p></fieldset>
<fieldset><legend>Your letter</legend>{piece_html}</fieldset>
<fieldset><legend>Photos (optional)</legend>
<div class="xp-photos" id="xpPhotos"><label class="xp-add" id="xpAdd">+ Add photos<input type="file" id="xpFile" accept="image/*" multiple></label></div>
<p class="xp-hint">Up to 3: in the train window, on the tunnel wall and on the arrival platform. Without photos the journey still works.</p>
<p class="xp-status" id="xpPhStat" role="status"></p></fieldset>
<div class="xp-actions">
<button type="button" class="xp-quiet" id="xpPreview">Preview the journey</button>
<button type="submit" class="lx-btn" id="xpGo">Get my link</button>
</div>
<div class="xp-consent" id="xpConsent" hidden>
<p id="xpConsentT"></p>
<div class="xp-actions"><button type="button" class="lx-btn" id="xpUp">Upload and get my link</button><button type="button" class="xp-quiet" id="xpNoPh">Without photos</button></div>
<div class="xp-bar" id="xpBar" hidden><i></i></div>
<p class="xp-status" id="xpUpStat" role="status"></p>
</div>
<p class="lx-fine">Free. Your letter lives in the link itself. Photos are uploaded only when you get your link, and deleted after 60 days.</p>
</div>
<div class="xp-done" id="xpDone" hidden tabindex="-1">
<h2 id="xpDoneH"></h2>
<p>Send it now. When they open it, the journey starts with their ticket.</p>
<label class="sr-only" for="xpLink">Your link</label><input type="text" class="xp-link" id="xpLink" readonly>
<div class="xp-share">
<a class="lx-btn" id="xpWa" target="_blank" rel="noopener">Send on WhatsApp</a>
<div class="xp-share-row"><button type="button" class="xp-quiet" id="xpCopy">Copy link</button><button type="button" class="xp-quiet" id="xpShare" hidden>Share…</button></div>
<a class="xp-quiet" id="xpOpen">Preview their journey</a>
</div>
<button type="button" class="xp-again" id="xpEditAgain">Change the letter</button>
</div>
</form>
</section>

<section class="xp-sec xp-pro" aria-labelledby="pro-h">
<h2 id="pro-h">Want more? Pro video styles</h2>
<p class="xp-lead">Make them a Christmas film too: your photos, their name, music and your own voice, as a video to send or keep. Pro is a one-time payment per card.</p>
<ul class="xp-clips">{clips}</ul>
<p><a class="lx-btn" href="/xmas/pro/make.html" data-pro-link>See all Pro styles</a></p>
</section>

<!-- ★2 (/xmas/ads.json express_maker): one banner below the whole maker, above the questions; lazy -->
<div class="xp-sec"><div class="ad-slot" data-ad-slot="express_maker" data-ad-sizes="728x90,300x250"></div></div>
<section class="xp-sec xp-faq" aria-labelledby="faq-h">
<h2 id="faq-h">Questions</h2>
{faq_html}
</section>
</main>
<footer class="foot">
<p class="foot-cta"><a class="lx-btn" href="#book">Book their seat</a></p>
<p><a href="/xmas/">Christmas e-cards</a> · <a href="/xmas/wishes/">Christmas wishes</a> · <a href="/xmas/bible-verses/">Bible verses</a> · <a href="/">vibequiz quizzes</a></p>
<p class="foot-small">Free, no sign-up. Illustrations created with AI. Photos you add are deleted after 60 days.</p>
<p><a href="/pricing/">Pricing</a> · <a href="/terms/">Terms</a> · <a href="/privacy/">Privacy</a> · <a href="/refund/">Refunds</a> · <a href="/contact/">Contact</a></p>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script type="module" src="/xmas/js/express/maker.js"></script>
<script type="module" src="/xmas/js/core/adslots.js"></script>
</body>
</html>
""")
    return "\n".join(out)


def build(dist_xmas, site=None, sp=None):
    with open(os.path.join(ROOT, "data", "site.json"), encoding="utf-8") as f:
        sj = json.load(f)
    ride = os.path.join(dist_xmas, "express", "ride", "index.html")
    if os.path.exists(ride):
        with open(ride, encoding="utf-8") as f:
            html = f.read()
        html = html.replace("{{EXPRESS_SMARTLINK}}", smartlink(sj))
        with open(ride, "w", encoding="utf-8", newline="\n") as f:
            f.write(html)
    if not (site and sp):
        return []
    out = os.path.join(dist_xmas, "express", "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(build_maker(sp, site, sj))
    return [(site["base_url"] + PATH, date.today().isoformat())]
