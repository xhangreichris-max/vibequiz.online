"""The Family Express maker (/xmas/family/, indexed, in the sitemap), built after the xmas SEO pages (build.py).

Classic Luxe parts (seo_pages.head / crumbs / FAQ schema, landing.inline_css + season), its own css/family-maker.css,
js/family/maker.js. The ride (/xmas/family/ride/) is a static page in public/ (noindex). Prices come from prices.js via
the {{PRICE_*}} values build.py passes in (and the page's applyPrices for USD visitors).
Returns [(url, lastmod)] for the sitemap.
"""
import os
import re
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # xmas/
PUBLIC = os.path.join(ROOT, "public")
PATH = "/xmas/family/"
TITLE = "Family Express: a family Christmas train ride | Vibequiz"
META = ("A first-class Christmas train ride for your whole family: a ticket, a compartment and a star for every name, "
        "your photos and a letter. Part of the Family Pack.")

CHAPTERS = [
    ("I", "wallet", "First Class", "A ticket wallet with a ticket for every passenger, and one surprise seat."),
    ("II", "door", "Reserved for You", "A door with each name on it. Hold the handle and it swings open."),
    ("III", "corridor", "The Memory Corridor", "Walk slowly: your memories light up in the frames as you pass."),
    ("IV", "lounge", "The Lounge Car", "Photo ornaments spin on the tree, and a letter rises from under it."),
    ("V", "dome", "Under the Stars", "A star for each of you, joined into one constellation."),
    ("VI", "portrait", "Arrival", "Your family portrait in a gold frame, waiting on the platform."),
    ("VII", "clock", "Midnight", "Hold the clock to count down to 2027, then your tickets to keep."),
]
FAQ = [
    {"q": "What is the Family Express?",
     "a": "A Christmas train ride for your whole family that opens from one link: each of you gets a ticket, a compartment with your photo and a star in the sky, with your memories and a letter from you."},
    {"q": "How much is it?",
     "a": "It is part of the Family Pack, a one-time payment. A Family Pack has 10 cards; each Family Express ride uses 1, and the rest work as Pro film cards."},
    {"q": "Can I see it before I pay?",
     "a": "Yes. The whole ride plays free with a sample family, so you can see every chapter first."},
    {"q": "How many people can ride?",
     "a": "From 2 to 6 passengers, plus an optional extra seat for someone far away or remembered."},
    {"q": "Where do our photos go?",
     "a": "They are uploaded only when you make your link, and they delete themselves after 60 days. Without photos, each person gets a gold monogram instead."},
]
STEPS = ["Family", "Passengers", "+1 seat", "Family photo", "Memories", "Letter"]


def build_maker(sp, site, season, prices):
    esc = sp.esc
    lx = sp._landing()
    nav, crumb_ld = sp.crumbs(site, [("Home", "/"), ("Christmas e-cards", "/xmas/"), ("Family Express", PATH)])
    crumbs_html = re.search(r'<nav class="crumbs".*?</nav>', nav, re.S).group(0)
    faq_html, faq_ld = sp.faq_block(FAQ)
    css = lx.inline_css("tokens.css", "base.css", "components.css")
    own = open(os.path.join(PUBLIC, "css", "family-maker.css"), encoding="utf-8").read()
    own = re.sub(r"/\*.*?\*/", "", own, flags=re.S).replace("../fonts/", "/xmas/fonts/")
    css += "\n" + "\n".join(l.strip() for l in own.splitlines() if l.strip())
    season_js = re.sub(r"/\*.*?\*/", "", open(os.path.join(PUBLIC, "js", "core", "season.js"), encoding="utf-8").read(), flags=re.S).strip()
    extra = (f"<script>{season_js}</script>\n"
             '<link rel="preload" href="/xmas/art/family/portrait.webp" as="image" fetchpriority="high">\n'
             '<link rel="preload" href="/xmas/fonts/great-vibes-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
             '<link rel="preload" href="/xmas/fonts/cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>\n')
    out = [sp.head(site, title=TITLE, meta=META, path=PATH, og_image="/xmas/og/family.jpg", og_alt="A gold-framed family portrait on a station platform",
                   ld_blocks=[crumb_ld, faq_ld], css=css, html_attrs=lx.season_attrs(esc, season, {}), extra=extra, theme_color="#030409", body_open="")]
    fam = f"₹{prices['family']}" if prices else "₹199"
    cards = str(prices["familyCards"]) if prices else "10"
    chapters = "".join(f'<li><img src="/xmas/art/family/t-{img}.webp" width="300" height="400" loading="lazy" decoding="async" alt="">'
                       f'<b>Chapter {n}</b><h3>{esc(t)}</h3><p>{esc(d)}</p></li>' for n, img, t, d in CHAPTERS)
    steps = "".join(f'<li><button type="button" data-go="{i}" aria-label="Step {i + 1}: {esc(s)}">{i + 1}<span>{esc(s)}</span></button></li>' for i, s in enumerate(STEPS))
    out.append(f"""<header class="lx-top"><a class="lx-mark" href="/">vibequiz<i>.</i></a></header>
<main>
<section class="fm-hero" aria-labelledby="h1">
<img src="/xmas/art/family/portrait.webp" alt="" width="948" height="1659" fetchpriority="high">
<div class="fm-title"><p class="fm-kick">FAMILY EXPRESS</p><h1 id="h1">First Class <span>for the Family</span></h1></div>
<div class="fm-low">
<p class="fm-sub">A Christmas train ride for your whole family: a ticket, a compartment and a star for every name, your memories and a letter from you.</p>
<div class="fm-cta"><a class="lx-btn" href="/xmas/family/ride/">Watch the sample ride</a><a class="fm-quiet" href="#make">Make yours</a></div>
<p class="lx-fine">The sample ride shows a fictional sample family. About 3 minutes, sound on.</p>
</div>
</section>
<div class="fm-sec">{crumbs_html}</div>

<section class="fm-sec" aria-labelledby="ch-h">
<h2 id="ch-h">Seven chapters, one family</h2>
<p class="fm-lead">They open one link and ride the train themselves: tapping, holding and walking through each car.</p>
<ol class="fm-chapters">{chapters}</ol>
</section>

<section class="fm-sec" id="make" aria-labelledby="make-h">
<h2 id="make-h">Make your family's ride</h2>
<p class="fm-lead">Six short steps. You can see the whole sample ride before you pay.</p>
<ol class="fm-steps" id="fmSteps">{steps}</ol>
<form class="fm-form lx-paper" id="fmForm" novalidate>
<p class="fm-err" id="fmErr" role="alert" hidden></p>
<fieldset class="fm-step" data-step="0"><legend>Your family</legend>
<div class="fm-grid"><div class="fm-field"><label for="fFam">Family name</label><input type="text" id="fFam" maxlength="22" placeholder="e.g. The Carters" autocomplete="off"></div>
<div class="fm-field"><label for="fFrom">From</label><input type="text" id="fFrom" maxlength="16" placeholder="e.g. Mum" autocomplete="off"></div></div>
<p class="fm-hint">The family name is on every ticket and on the portrait's plaque. "From" signs the letter.</p></fieldset>
<fieldset class="fm-step" data-step="1" hidden><legend>Passengers (2 to 6)</legend>
<div id="fPax"></div><button type="button" class="fm-add" id="fAddPax">+ Add a passenger</button>
<p class="fm-hint">Each passenger gets a door with their name, a compartment with their photo, a luggage tag with their line for 2026, an ornament, a star and a ticket.</p></fieldset>
<fieldset class="fm-step" data-step="2" hidden><legend>A +1 seat (optional)</legend>
<label class="fm-check"><input type="checkbox" id="fXon"> Add an extra seat for someone far away, or remembered</label>
<div id="fX" hidden></div></fieldset>
<fieldset class="fm-step" data-step="3" hidden><legend>Family photo (optional)</legend>
<div id="fFamPh"></div><p class="fm-hint">It waits in a gold frame on the platform at the end. Without one, a gold monogram.</p></fieldset>
<fieldset class="fm-step" data-step="4" hidden><legend>Memories (up to 4, optional)</legend>
<div id="fMem"></div><p class="fm-hint">They hang in the memory corridor. Each gets a short caption.</p></fieldset>
<fieldset class="fm-step" data-step="5" hidden><legend>The letter under the tree</legend>
<div class="fm-field"><label for="fLetter">Your letter <i id="fLetterN">0 / 300</i></label><textarea id="fLetter" maxlength="300" rows="5"></textarea></div>
<p class="fm-hint">It rises from under the tree in the lounge car, signed with your name.</p></fieldset>
<div class="fm-nav"><button type="button" class="fm-quiet" id="fBack">Back</button><button type="button" class="lx-btn" id="fNext">Next</button></div>
<div class="fm-pay" id="fPay" hidden></div>
<p class="lx-fine">Photos are uploaded only when you make your link, and auto-delete after 60 days.</p>
</form>
<div class="fm-done lx-paper" id="fDone" hidden tabindex="-1"></div>
</section>

<section class="fm-sec" aria-labelledby="price-h">
<h2 id="price-h">Part of the Family Pack</h2>
<p class="fm-lead">A Family Pack is <b data-price="family">{fam}</b>, a one-time payment, with {cards} cards. Each Family Express ride uses 1 card; the others work as Pro film cards, with the Dinner Table film and printable QR cards. <a href="/pricing/">See all prices</a>.</p>
</section>

<section class="fm-sec fm-faq" aria-labelledby="faq-h">
<h2 id="faq-h">Questions</h2>
{faq_html}
</section>
</main>
<footer class="foot">
<p><a href="/xmas/">Christmas e-cards</a> · <a href="/xmas/express/">The Christmas Eve Express</a> · <a href="/xmas/pro/make.html">Pro film cards</a> · <a href="/">vibequiz quizzes</a></p>
<p class="foot-small">Illustrations and the sample family are created with AI; the sample family is fictional. Photos you add auto-delete after 60 days.</p>
<p><a href="/pricing/">Pricing</a> · <a href="/terms/">Terms</a> · <a href="/privacy/">Privacy</a> · <a href="/refund/">Refunds</a> · <a href="/contact/">Contact</a></p>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script type="module" src="/xmas/js/family/maker.js"></script>
</body>
</html>
""")
    return "\n".join(out)


def build(dist_xmas, site, sp, prices=None):
    import json
    with open(os.path.join(ROOT, "data", "site.json"), encoding="utf-8") as f:
        season = json.load(f)
    out = os.path.join(dist_xmas, "family", "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(build_maker(sp, site, season, prices))
    return [(site["base_url"] + PATH, date.today().isoformat())]
