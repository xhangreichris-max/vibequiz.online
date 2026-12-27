"""board_pages.py: /newyear/wallpapers/ and /newyear/vision-board/ as plain HTML (called by pages.py at build).

Data: data/wallpapers.json + public/cards/cards.json, data/vision.json. Everything people read, every picture and every
download link is in the HTML; js/bands.js only fills the ad bands and js/board.js adds Copy, Save as image and the word tool.
The anchors are used by Pinterest pins, so they must not change: #<card id>, #plain-dark, #festive-loom on the wallpapers;
#words, #printable, #your-word, #quotes, #festive-loom, #funny, #party on the vision board.
Returns [url] for the sitemap.
"""
import html
import json
import os

e = html.escape
NY = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda *p: json.load(open(os.path.join(NY, *p), encoding="utf-8"))
typo = lambda s: e(s.replace("'", "\u2019").replace(' "', " \u201c").replace('" ', "\u201d "), quote=False)
ad = lambda slot, kind="": (f'<div class="adband{" nat" if kind else ""}"><div class="ad-slot" data-ad-slot="{slot}" data-ad-manual '
                            + ('data-ad-type="native"' if kind else 'data-ad-sizes="300x250" data-ad-sandbox') + "></div></div>")


def shell(base, path, title, desc, h1, intro, og, og_alt, body, scripts, ogt):
    url = f"{base}/newyear/{path}/"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#1d1711">
<meta property="og:type" content="website"><meta property="og:url" content="{url}">
<meta property="og:title" content="{e(ogt)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{base}/newyear/og/{og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{e(og_alt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/xmas/fonts/cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/newyear/css/ny.css">
<link rel="stylesheet" href="/newyear/css/boards.css">
</head>
<body>
<div class="app wide">
<div class="top"><a class="brand" href="/newyear/"><b>vibequiz</b> · New Year 2027</a><a class="btn sm pri" href="/newyear/make/">Make a card</a></div>
<header class="hero"><h1>{e(h1)}</h1>{intro}</header>
{body}
<p class="foot">Free · no sign-up · no app. Card art created with AI. <a href="/newyear/">All New Year cards</a> · <a href="/newyear/wallpapers/">Wallpapers</a> · <a href="/newyear/vision-board/">Vision board</a> · <a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a></p>
</div>
{scripts}
</body>
</html>
"""


def shot(name, version, file, alt, label, eager=False):
    dl = "vibequiz-" + file + ".jpg"
    pr = ' fetchpriority="high"' if eager else ' loading="lazy" decoding="async"'
    return (f'<figure class="shot"><img src="/newyear/wallpapers/preview/{file}.webp" alt="{e(alt)}" width="400" height="711"{pr}>'
            f'<figcaption>{version}</figcaption><a class="btn" href="/newyear/wallpapers/files/{file}.jpg" download="{dl}" aria-label="Download {e(name)}, {version.lower()}">Download</a></figure>')


def wallpapers(base, cards):
    W = load("data", "wallpapers.json")
    is_light = lambda c: "light" in c["tags"]["style"]

    def card(c, eager=False):
        n, i = c["name"], c["id"]
        return (f'<section class="wall" id="{i}"><h3>{e(n)}</h3><p>{e(W["about"][i])}</p><div class="pair">'
                + shot(n, "Plain", f"{i}-plain", f"{n} phone wallpaper, plain, no text", "", eager)
                + shot(n, "Happy New Year 2027", f"{i}-happy-new-year-2027", f"{n} phone wallpaper with Happy New Year 2027 in gold foil", "", eager)
                + f'</div><a class="btn pri mk1" href="/newyear/make/?card={i}">Put their name on this card</a></section>')

    def extra(x):
        return (f'<section class="wall" id="{x["id"]}"><h3>{e(x["name"])}</h3><p>{e(x["about"])}</p><div class="pair one">'
                + shot(x["name"], "Plain, no year", x["id"], x["alt"], "")
                + f'</div><a class="btn pri mk1" href="/newyear/make/?card={x["card"]}">Put their name on a matching card</a></section>')

    cards = sorted((c for c in cards if c["id"] in W["about"]), key=lambda c: c["id"])   # its own 16 designs, in id order (pins)
    dark, light = [c for c in cards if not is_light(c)], [c for c in cards if is_light(c)]
    body = f"""<h2 class="sec">Dark and gold</h2>
<div class="walls">{"".join(card(c, k == 0) for k, c in enumerate(dark))}</div>
<section class="how" id="how"><h2 class="sec">How to set your wallpaper</h2><div class="cols">
<div><h3>On iPhone</h3><ol><li>Tap Download, then save the picture to Photos.</li><li>Open it in Photos and tap Share.</li><li>Choose Use as Wallpaper, then Add.</li></ol></div>
<div><h3>On Android</h3><ol><li>Tap Download. The picture goes to your gallery.</li><li>Open it and tap the menu.</li><li>Choose Set as wallpaper, then Lock screen.</li></ol></div></div>
<p class="tip">Nothing saved? Some apps block downloads. Press and hold the picture that opens, then choose Save image.</p></section>
{ad("ny-wp-mid")}
<h2 class="sec">Light and snowy</h2>
<div class="walls">{"".join(card(c) for c in light)}</div>
<h2 class="sec">No year, no message</h2><p class="lead">Two designs you can keep long after January.</p>
<div class="walls solo2">{"".join(extra(x) for x in W["extra"])}</div>
<section class="how"><h2 class="sec">Will it fit my phone?</h2><p class="lead" style="margin-bottom:0">Every wallpaper is a 1080 × 1920 JPG. Longer phones, like most iPhones, trim a little off the left and right, so we kept the words in the middle where every screen shows them. The top stays quiet for your clock.</p></section>
<div class="end"><h2 class="sec" style="margin-top:36px">Send one with their name on it</h2><p class="lead">The same designs are animated cards. Add a name, a message and a photo, and they open it by untying a ribbon.</p><a class="btn pri" href="/newyear/make/">Make a New Year card</a><p class="tip">Planning your year? Try the <a href="/newyear/vision-board/">2027 vision board words</a>.</p></div>
{ad("ny-wp-end", "native")}"""
    intro = """<p>Pick a design, tap Download and set it as your lock screen. Each one comes plain or with &ldquo;Happy New Year 2027&rdquo; in gold foil.</p>"""
    return shell(base, "wallpapers", "Free New Year 2027 Wallpapers for iPhone and Android",
                 "18 free New Year 2027 phone wallpapers in black and gold, emerald, burgundy, silver and champagne. Plain or with Happy New Year 2027 in gold foil.",
                 "Free New Year 2027 phone wallpapers", intro, "wallpapers.jpg", "Four New Year 2027 phone wallpapers in black, emerald, champagne and midnight blue", body,
                 '<script type="module" src="/newyear/js/bands.js"></script>', "Free New Year 2027 phone wallpapers")


def vision(base, cards):
    V = load("data", "vision.json")
    inks, F = "KEBIC", "/newyear/vision-board/files/"
    tone = lambda i: inks[(i + i // 5) % 5]
    words = "".join(f'<li><button type="button" class="{f} {k}">{typo(t)}</button></li>' for row in V["sheet"][1:] for t, f, k, _ in row)
    q = lambda t, i, send=False: (f'<li class="q {tone(i)}" data-ink="{tone(i)}"><p>{typo(t)}</p><div><button type="button" data-do="copy">Copy</button><button type="button" data-do="save">Save as image</button>'
                                 + ('<button type="button" data-do="send" hidden>Send</button>' if send else "") + "</div></li>")
    loom = "".join(f'<li class="q" data-loom><article><p>{e(t)}</p><div><button type="button" data-do="copy">Copy</button><button type="button" data-do="save">Save as image</button></div></article></li>' for t in V["loom"])
    light = {c["id"] for c in cards if "light" in c["tags"]["style"]}
    bgs = ""
    for k, b in enumerate(V["word_backgrounds"]):
        i = b["id"]
        full, small = (f"/newyear/cards/{i}/card.webp", f"/newyear/cards/{i}/card-720.webp") if i[0].isdigit() else (f"/newyear/wallpapers/files/{i}.jpg",) * 2
        bgs += f'<button type="button" class="chip{" on" if not k else ""}" aria-pressed="{"false" if k else "true"}" data-id="{i}" data-full="{full}" data-small="{small}" data-light="{int(i in light)}">{e(b["name"])}</button>'
    pv = "/newyear/vision-board/preview/"
    body = f"""<section id="words"><h2 class="sec">Words to cut out and pin</h2><p class="lead">Print the sheet, cut out the words that fit your year and pin them to your board. You can also tap a word below to put it on your phone.</p>
<div class="sheet" id="printable"><img src="{pv}word-sheet.webp" alt="Printable 2027 vision board word sheet in black, gold, emerald, burgundy and ivory" width="640" height="905" fetchpriority="high">
<div class="two"><a class="btn pri" href="{F}2027-vision-board-words.pdf" download>Get the PDF</a><a class="btn" href="{F}2027-vision-board-words.png" download>Get the PNG</a></div></div>
<p class="tip" style="margin-bottom:22px">One A4 page. On US Letter paper, choose Fit to page. Thicker paper looks best.</p>
<ul class="words">{words}</ul></section>
<section id="your-word"><h2 class="sec">Type your own word</h2><p class="lead">One word for 2027, in gold foil on your lock screen.</p>
<div class="tool"><canvas id="wordPv" width="540" height="960" role="img" aria-label="Preview of your word on a phone wallpaper"></canvas><div>
<label class="t" for="word">Your word</label><input type="text" id="word" maxlength="22" placeholder="Courage" autocomplete="off" enterkeyhint="done">
<div class="grp"><label class="t" id="bgL">Background</label><div class="chips" id="bgs" role="group" aria-labelledby="bgL">{bgs}</div></div>
<div class="grp"><label class="t" id="fcL">Lettering</label><div class="chips" id="faces" role="group" aria-labelledby="fcL"><button type="button" class="chip on" data-v="caps" aria-pressed="true">Capitals</button><button type="button" class="chip" data-v="script" aria-pressed="false">Handwritten</button></div></div>
<label class="t grp" style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="wline" checked style="width:22px;height:22px;accent-color:#c9a24a">Add &ldquo;My word for 2027&rdquo;</label>
<button class="btn pri" type="button" id="wordSave">Save to my phone</button><p class="tip">1080 × 1920, made on your phone. Nothing is uploaded.</p></div></div></section>
<section id="quotes"><h2 class="sec">30 short quotes and affirmations</h2><p class="lead">Copy the words, save one as an image, or print all 30 as cards.</p>
<div class="chips shape" id="shape" role="group" aria-label="Image shape"><button type="button" class="chip on" data-v="phone" aria-pressed="true">Phone image</button><button type="button" class="chip" data-v="square" aria-pressed="false">Square image</button></div>
<ul class="quotes">{"".join(q(t, i) for i, t in enumerate(V["quotes"]))}</ul>
<div class="two solo" style="margin-top:20px"><a class="btn pri" href="{F}2027-vision-board-quote-cards.pdf" download>Print the 30 cards (PDF)</a></div></section>
<section class="how" id="party"><h2 class="sec">How to host a vision board night</h2><p class="lead">Two hours, one table and a few friends.</p><div class="cols">
<div><h3>Put on the table</h3><ul><li>One word sheet and one sheet of card per person</li><li>Old magazines, scissors and glue sticks</li><li>Pens, tape and a few printed photos</li><li>Snacks that don&rsquo;t leave crumbs on the glue</li></ul></div>
<div><h3>Run the evening</h3><ol><li>Phones away. Everyone writes three things they want more of.</li><li>Cut first, for 40 minutes. Don&rsquo;t glue yet.</li><li>Lay it all out, take half of it off, then glue.</li><li>Go round the table: one word each, and why.</li><li>Take a photo of your board and make it your lock screen.</li></ol></div></div></section>
{ad("ny-vb-mid")}
<section id="festive-loom"><h2 class="sec">Festive Loom word cards</h2><p class="lead">A warmer, handwoven look for a boho board, a journal page or a frame on your desk, on our Festive Loom Sunrise cloth.</p>
<div class="sheet"><img src="{pv}loom-cards.webp" alt="Printable word cards on handwoven striped cloth in cream, red, blue, ochre and green" width="640" height="905" loading="lazy" decoding="async">
<div class="two solo"><a class="btn pri" href="{F}festive-loom-word-cards.pdf" download>Print the 8 cards (PDF)</a></div></div>
<ul class="quotes loomq" style="margin-top:24px">{loom}</ul></section>
<section id="funny"><h2 class="sec">Honest goals for real people</h2><p class="lead">Pin one between the serious ones, or send it to the friend it describes.</p>
<ul class="quotes">{"".join(q(t, i + 3, True) for i, t in enumerate(V["funny"]))}</ul>
<div class="two solo" style="margin-top:20px"><a class="btn pri" href="{F}2027-funny-goals-cards.pdf" download>Print the funny ones (PDF)</a></div></section>
<div class="end"><h2 class="sec">Share the start of the year</h2><p class="lead">Send a friend a New Year card with their name on it. They open it by untying a ribbon.</p><a class="btn pri" href="/newyear/make/">Make a New Year card</a><p class="tip">Want a full picture instead of a word? See the <a href="/newyear/wallpapers/">New Year wallpapers</a>.</p></div>
{ad("ny-vb-end", "native")}
<dialog class="pic" id="pic" aria-label="Your picture"><img id="picImg" alt="Your finished picture"><p>If it didn&rsquo;t save, press and hold the picture and choose Save image.</p><div class="row2"><button class="btn pri" type="button" id="picSave">Save</button><button class="btn" type="button" id="picShare" hidden>Share</button><button class="btn" type="button" id="picX">Close</button></div></dialog>"""
    intro = """<p>Free words to print and cut out, short quotes to save, and a tool that puts your own word on your phone in gold foil.</p>
<nav class="jump" aria-label="On this page"><a href="#words">Word sheet</a><a href="#your-word">Your word</a><a href="#quotes">Quotes</a><a href="#festive-loom">Festive Loom</a><a href="#funny">Funny goals</a><a href="#party">Host a night</a></nav>"""
    return shell(base, "vision-board", "2027 Vision Board Words, Quotes and Free Printables",
                 "Free 2027 vision board printables: a word sheet to cut out (PDF and PNG), 30 short quotes to copy or save, funny goals, and your own word as a phone wallpaper.",
                 "2027 vision board words and quotes", intro, "vision-board.jpg", "2027 vision board word tags in black, emerald, burgundy and ivory with gold lettering", body,
                 '<script type="module" src="/newyear/js/board.js"></script>\n<script type="module" src="/newyear/js/bands.js"></script>', "2027 vision board words, quotes and free printables")


def build(dist_ny, base, cards):
    for path, page in (("wallpapers", wallpapers), ("vision-board", vision)):
        d = os.path.join(dist_ny, path)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(page(base, cards))
    return [f"{base}/newyear/wallpapers/", f"{base}/newyear/vision-board/"]
