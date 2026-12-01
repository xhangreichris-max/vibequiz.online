> **Superseded by .claude/skills/xmas-card-builder (29 Nov 2026). Kept for history.**

# Window Card: Christmas 2026, build brief for Claude Code

> Chris: put this file and `reference-demo.html` in `C:\Projects\vibequiz.online\xmas\`, open Claude Code in `C:\Projects\vibequiz.online`, and paste the kickoff prompt at the bottom of this file.

---

## 1. What we are building

A viral, interactive Christmas card that someone sends to one friend on WhatsApp, iMessage or Instagram.

- The **sender** makes it in under 40 seconds: the friend's name, a window, the occasion, a message, an optional Bible verse, then Share.
- The **recipient** gets a sealed envelope addressed to them by name. It opens into a magical window they light up themselves; most windows play a carol as they go. That opens into a vintage Christmas card with a KJV verse, the sender's message and a handwritten-style signature.
- The recipient leaves with a personal **phone wallpaper / status image**, and can **"light one back"** to the sender or send a card to someone else. That is the viral loop.

The style is **Western Christmas** (US, UK, Canada, Australia; also the Philippines and English-speaking Africa). The audience is worldwide and the copy is in English. It should look premium, vintage and hand-made, never glittery or stock-looking.

`reference-demo.html` is a working single-file prototype of the recipient flow for all 7 windows. Treat it as the **behaviour spec**: it shows the flow, interactions, timings, verses and copy. It is **not** the code architecture. Rebuild it properly and make it look and sound far more realistic.

---

## 2. Hard constraints

1. **Do not break vibequiz.online.** Do not modify existing quiz pages, `quizzes-config.json`, `template*.html`, `quiz-engine.js` or `style.css`. Everything lives under `xmas/`.
   - The only allowed change outside `xmas/` is the small addition (approved by Chris) that copies `xmas/public/` to `dist/xmas/` during the build. Quiz pages, the sitemap and URLs must stay exactly the same.
   - If a `vibequiz-v2-builder` skill or SEO guardrail file exists in the repo, read it first and follow it.
2. **Chris's internet is a phone hotspot with a 1.5–3 GB daily limit.** Avoid heavy installs.
   - No React, no Next.js, no big toolchains.
   - Plain HTML, CSS and ES modules, with small libraries vendored into `xmas/public/vendor/`.
   - Ask before any `npm install` over about 20 MB.
   - No build step for the card: GitHub Actions only copies the files.
3. **Fully static, zero running cost.** It is hosted on the existing GitHub Pages site at `https://vibequiz.online/xmas/`. There is no server, database, file storage or AI API.
4. **Bible text: KJV or WEB only** (public domain). Never NIV, ESV or NLT.
5. **Music:**
   - The carols are public-domain *compositions*, but most *recordings* are copyrighted.
   - Use only our own synthesized playback, or samples and recordings that are explicitly CC0 or Pixabay-licence.
   - Keep a `xmas/ASSETS-LICENSES.md` listing every asset, where it came from and its licence.
6. **No trademarks:** no Grinch, Elf, Hallmark, Coca-Cola Santa, Disney or real movie titles.
7. **"Weather" = day or night from the recipient's local clock only.** No weather API and no location lookup. Snow is a decorative choice, not live data.
8. **Privacy:**
   - No accounts, no photo uploads, no tracking, no counters.
   - Card data is never stored anywhere. It lives only inside the link, after the `#`, which browsers never send to the server.
9. **Performance budget:**
   - First screen: under 400 KB of transfer.
   - Each window's assets load lazily, under about 1.2 MB per window including audio.
   - Images as WebP or AVIF.
   - It must feel smooth on a mid-range Android phone.
10. **Always ask Chris before:** committing, pushing, merging into `main` (which deploys), editing `build.py` or the workflow, or deleting anything.

---

## 3. Hosting and architecture (static, GitHub Pages)

- The code lives in `vibequiz.online/xmas/`. It is published at **`https://vibequiz.online/xmas/`** by the existing `build.py` and `.github/workflows/deploy.yml` (from `dist/` to the `gh-pages` branch).
- The build copies `xmas/public/` to `dist/xmas/` and nothing else. The quiz pages, sitemap and URLs stay exactly the same.
- There is no server code. Everything runs in the browser.

```
xmas/
  public/                 → published as /xmas/
    index.html            landing + sender flow                  (/xmas/)
    c/index.html          recipient app shell (dev/testing)      (/xmas/c/?w=…)
    c/<window>/index.html one static copy per window, own OG     (/xmas/c/stable/#…)  [Phase 3]
    css/  js/  vendor/    (gsap, howler, gifenc …)
    js/messages.js        curated message templates per occasion
    js/verses.js          KJV verse text
    og/<window>.jpg       one static link-preview image per window
    js/windows/<id>/module.js   per-window code (scene, interaction, reveal)
    windows/<id>/         per-window assets: layers/ (webp), audio/
  ASSETS-LICENSES.md
  BUILD-BRIEF.md, reference-demo.html   (not published)
```

**Card data lives in the link.** There is no database.

- The format is `https://vibequiz.online/xmas/c/<window>/#<payload>` (e.g. `/xmas/c/stable/#…`), where the payload is compact base64url.
- The payload holds: to, from, window, occasion, verse on/off, a message id *or* short custom text, objects, and the open-after date.
- Keep links as short as possible:
  - Use small numeric codes for the window, occasion, objects and message id.
  - Use a short day code for the date.
  - Use a version prefix so the format can change later.
  - Cap the lengths of names and custom text.
- Never use URL shorteners.
- The `#` part is never sent to the server, so nothing about the card is logged or stored.
- A bad or broken payload shows a friendly "this card couldn't be opened" screen with a "Make your own" button.

**Link preview (OG):** these are static, because GitHub Pages can't make a different preview for each link.

- **Decided: per-window card paths.** Card links use `/xmas/c/<window>/#<payload>`.
- There is one static page per window, `c/<window>/index.html` (stable, glass, stars, candle, shepherd, cottage, city). Each page loads the same app and has its own `og:image`.
- **One prebuilt OG image per window** (`og/<window>.jpg`, 1200×630 JPG, aim under about 150 KB).
- Generic text on every page: `og:title` = "Someone sent you a window ✉️" and `og:description` = "Open it when you have a quiet minute. Sound on 🔊".
- **Every `/xmas/c/` page has `<meta name="robots" content="noindex">`. None of them are ever added to `sitemap.xml`.**
- The *personal* preview (the friend's name on the envelope) comes from the shared **image file** itself (see Share below), not from OG tags.

**Share:**

1. Use the Web Share API with **files**: the envelope image (PNG or JPG, with "For Jake" and the wax seal, rendered on the client in a canvas), plus the caption and the link.
2. Fallbacks:
   - A WhatsApp `https://wa.me/?text=` link with the caption and link.
   - Copy link.

---

## 4. Libraries (vendored, small)

| Library | Use | Note |
|---|---|---|
| GSAP (core; plus SplitText and MorphSVG if needed) | All timelines and motion | Became free for commercial use in 2025; verify the licence page |
| Howler.js | Audio sprites, fades, unlocking audio on iOS | ~10 KB gz |
| Web Audio (own code) | Bell and choir synthesis for interactive notes | Already in the demo; upgrade the tone with CC0 bell samples |
| gifenc (or similar tiny encoder) | 2–3 s looping envelope GIF for sharing | Test the WhatsApp behaviour |
| Canvas 2D | Frost, snow, sparkles, fireworks, wallpaper export | Keep the demo approach, add textures |

Optional, only if it clearly improves realism and stays within budget: Lottie for small flourishes, or a WebGL shader for frost and glass light. Ask first.

---

## 5. Realistic visuals: pre-generated AI paintings

Each window gets **one set of high-quality painted layers, generated once** and stored as assets. No per-user image generation.

- **Layers per window:** `bg` (sky/far), `mid` (scene), `fg` (frame/sill/foreground), and a separate `lit` overlay (the warm-light version) for crossfading.
- **Size:** 1080×1350 master, exported to WebP at about 900 px wide for mobile.
- **Parallax:** shift the layers by 4–14 px with device tilt (iOS needs a permission tap, so add a "✨ Tilt" button) or by finger or mouse position.
- **Dynamic overlays drawn in code on top of the painting:**
  - the name in the frost
  - day or night tint from the recipient's local clock, with decorative snow
  - the sender's chosen objects (dog, mug, guitar…) as small painted PNG stickers placed at fixed anchor points per window
  - hidden names (on the stocking, carved in the beam, an initial in a glass panel, the star pattern)

**Before generating:** Chris will make the paintings with his own AI image tool. Check that tool's licence allows commercial use, and record it in `ASSETS-LICENSES.md`.

Shared style for every prompt: *"vintage hand-painted Christmas card illustration, gouache and watercolor, warm candlelight, muted jewel tones, fine paper texture, 1950s storybook style, no text, no people's faces in detail"*.

| Window | Layer prompt idea |
|---|---|
| Stable | Night Bethlehem stable seen through a rustic wooden window, silhouettes of Mary, Joseph and a manger, a donkey, a huge Star of Bethlehem casting a soft beam |
| Stained glass | Gothic arched church window with a rose window, Star of Bethlehem and manger motif in jewel-tone glass, in an unlit version and a sunlit version |
| Starry night | Desert night sky over distant Bethlehem rooftops, three wise men on camels in silhouette on the dunes |
| Candle | Snowy cottage window at night from inside, brass candlestick on the sill, a snowy lane outside with lanterns |
| Shepherds | Hillside at night with shepherds and sheep, a cloud-covered sky; a separate layer with three angels in golden light |
| Cottage | Cozy cottage interior seen through a frosted window: fireplace, decorated tree, wrapped gifts |
| City | Snowy city street at night, brownstone apartments with many windows, string lights; dark and lit versions |

The frost texture, glass grain and paper grain are separate tileable textures.

---

## 6. Audio

- **Ambient bed per window** (loop, about 20–40 s, CC0): fire crackle, winter wind, church reverb ambience, a desert night breeze, city snow hush.
- **Interaction SFX** (CC0): wax seal crack, paper rustle, match strike, frost squeak, glass chime, a soft "whoosh" of light, church bells.
- **Carols:** keep the demo idea. The recipient's taps play the melody note by note, and the rest plays on reveal.
  - Use a real-sounding bell or celesta (sampled, CC0) plus a soft choir pad.
  - Melodies are in the demo: Silent Night, We Three Kings, O Come All Ye Faithful, The First Noel, Deck the Halls, Jingle Bells.
- **Handling:**
  - A global mute button.
  - Respect the silent switch on iOS (audio starts only after the first tap).
  - Captions and visuals must make sense with the sound off.

---

## 7. The recipient experience (spec = reference demo + upgrades)

| Step | What happens |
|---|---|
| 0. In the chat | A full-width envelope **image or GIF** (not just a link) with "For Jake" in copperplate script, a wax seal with the sender's initial, and a blurred frosted-window peek of the chosen window. The caption is written by the sender, e.g. "Jake, I made you something. Open it when you have a quiet minute. Sound on 🔊". |
| 1. Lobby (optional) | If the sender set "Do not open until Christmas Eve", show the blurred card, a countdown and an "Add to calendar" (.ics) button. |
| 2. Envelope | Address in script, a "Bethlehem Lane" postmark with the date, and a stamp. Tap the seal: it cracks, the flap opens, the card slides out. |
| 3. Window | The chosen window with its interaction (see table). Personal touches: the name in the frost, day/night from the local clock, the sender's objects, hidden names. |
| 4. Reveal | Warm light crossfade, the melody completes, a light sweep, sparkles. |
| 5. Vintage card | The window scene sits on the cover in an oval vignette. Tap to open: the verse writes itself in gold (KJV, reference in small caps), then "Dear Jake," and the message, then the sender's name signs itself in copperplate with a flourish and a wax stamp. Church bells. |
| 6. Keep and share | Primary button: **"Save as wallpaper / Post to status"** (a 1080×1920 image with their lit window, their name, the verse and a tiny site URL). Secondary: **"Send one back to Emma"** opens the sender flow with the names swapped and makes a new card; "Send a window card to someone". An Adsterra native banner goes **below** these buttons, only on this screen, loaded only after the card has been opened. |
| 7. Christmas morning (optional) | A sealed part of the card unlocks on 25 Dec (a bonus line or coupon). |

| Window | Interaction | Tune | Default verse (KJV) |
|---|---|---|---|
| Stable | Blow (mic) or wipe the frost | choir | Luke 2:11 |
| Stained glass | Tap panes to light them; each pane plays a note | Silent Night | John 1:5 |
| Starry night | Connect 8 stars into the Star of Bethlehem, then the wise men move | We Three Kings | Matthew 2:10 |
| Candle | Press and hold the wick; the flame grows; the lanterns and travellers appear | O Come All Ye Faithful | John 8:12 |
| Shepherds | Tap the clouds apart; angels appear | The First Noel | Luke 2:14 |
| Cottage | Blow or wipe the frost; the fire and tree lights come on | Deck the Halls | Luke 2:10 |
| City | Swipe across the buildings to light the windows | Jingle Bells | 2 Corinthians 9:15 |

**Every interaction has a fallback** ("or tap here…") after about 6 s, so nobody gets stuck.

**Variety: each person should get a slightly different experience:**

- Time of day (day or night) from the recipient's local clock.
- Occasion-driven verse, message and scene tweaks: new baby (a cradle), first Christmas together (two candles), missing someone (one extra candle, one bright star), far from home, a hard year, new home.
- The sender's objects in the scene.
- A small **rare variant** chance, about 1 in 15: northern lights, a shooting star or a golden frame. The card says "✨ You got a rare window". This will be expanded in a later brainstorm step; build the hook for it now.

---

## 8. The sender flow (about 40 seconds, mobile-first)

1. "Who is this for?": their name, plus the sender's name.
2. "Pick their window": a swipeable carousel of the 7 animated previews.
3. "What's the occasion?": Just Christmas, New baby, First Christmas together, Missing someone, Far from home, Hard year, New home.
4. "Add a Bible verse?": on by default, with 2–3 suggested verses (KJV) for that window and occasion, or "Classic, no verse".
5. "Your message": pick from curated templates for that occasion (10–15 each, in `js/messages.js`; show 3 at a time with a "show me others" button). The sender can edit one or write their own short text. No AI API.
   - An unedited template goes into the link as just its id.
   - Edited or custom text goes in as short text, with a capped length.
6. "Add something of theirs" (optional): pick up to 3 objects. **(Moved to Phase 4.)**
7. "When can they open it?": Now, or Christmas Eve / Christmas morning.
8. Preview, then **Share**:
   - Use the Web Share API with **files** (the envelope image with the name on it) plus text (caption + link).
   - Fallbacks: a WhatsApp text link, or Copy link.
9. Sender success screen: "Sent! Your window is on its way to Jake", plus "Make another". There are no open or reply counters. An Adsterra native banner may go below.

---

## 9. Monetization (launch)

- An Adsterra **native banner** goes only on the final keep-and-share screen (loaded only after the card has been opened) and on the sender's success screen.
- No popunders, no Social Bar, nothing on the reveal screens.
- Keep a placeholder `<div id="ad-slot">` and load the Adsterra code only in production, after the card has been opened.
- Premium (later, behind a feature flag): the sender's voice note, HD print PDF, extra windows, no watermark.

---

## 10. Build phases and acceptance checks

**Phase 0: setup**
- Create `xmas/` with the structure above.
- Add the approved small change to `build.py` that copies `xmas/public/` to `dist/xmas/`, and check that the quiz output is otherwise identical.
- Deploy a hello page by merging into `main`, only with Chris's OK. ✅ when `https://vibequiz.online/xmas/` loads.

**Phase 1: port the demo**
- Split `reference-demo.html` into modules: `core/flow.js`, `core/audio.js`, `core/frost.js`, `core/sparkles.js`, `card/vintage.js`, `windows/<id>/module.js` (each exports `{scene, interact, reveal, verse, tune}`).
- GSAP timelines replace the setTimeout chains.
- ✅ All 7 windows work end-to-end with the demo art, on Android Chrome and iOS Safari.

**Phase 2: realism**
- Painted layers, parallax, lit crossfades, textures, Howler audio, CC0 samples, rare-variant hook.
- ✅ Each window under its performance budget, 60 fps on a mid-range phone, works muted.

**Phase 3: sender flow and link format**
- The link payload encoder and decoder (versioned, base64url, as short as possible, with an error screen for bad links).
- Rendering the envelope image on the client, the static per-window OG images, and Web Share with the file, plus the fallbacks.
- ✅ A real card sent on WhatsApp shows the envelope image with the name and the link; tapping the link opens the card.

**Phase 4: personalization**
- Done early in Phase 3: occasions, 10 ready messages per occasion in `js/messages.js`, and the open-after lobby with .ics.
- Still to do: occasion-based verse suggestions, day/night from the local clock, objects (sender step 6), hidden names, and rare variants (about 1 in 15).
- ✅ Two cards with different inputs look clearly different.

**Phase 5: keep, share, loop**
- 1080×1920 wallpaper export, "Send one back" (makes a new card with the names swapped), and "send your own".
- ✅ The full loop works between two phones.

**Phase 6: launch hardening**
- Adsterra slot, a profanity filter on names and custom text (applied when the card is created and again when it is shown), and a friendly screen for broken links.
- `ASSETS-LICENSES.md` complete, and a privacy note page.
- A small footer line on the card pages (`/xmas/c/…`) and the sender page (`/xmas/`): "Illustrations created with AI." (The window paintings were made with OpenAI ChatGPT; the published WebP files carry no C2PA metadata, so the footer is the disclosure.)
- ✅ Lighthouse mobile performance at 85 or above. Chris has tested on his own phone and on a friend's iPhone.

**Timeline:** live by **1 Dec 2026**. The peak sending window is 20–25 Dec; on 26–31 Dec switch the copy to New Year.

---

## 11. KJV verse pool (window and occasion suggestions)

Use exact KJV text, checked against a public-domain source. Keep the refs below; add the text in `js/verses.js`.

- **Christmas story:** Luke 2:10, 2:11, 2:14; Isaiah 9:6; Matthew 1:23, 2:10; John 1:5, 1:14, 3:16; 2 Corinthians 9:15.
- **New baby:** Isaiah 9:6; Psalm 127:3.
- **First Christmas together:** Ecclesiastes 4:9; 1 Corinthians 13:13.
- **Missing someone:** Matthew 5:4; Revelation 21:4; Psalm 34:18.
- **Far from home:** Psalm 121:8; Joshua 1:9.
- **Hard year:** John 1:5; Isaiah 40:31; Lamentations 3:22–23.
- **New home:** Psalm 127:1; Numbers 6:24–26.

---

## 12. Kickoff prompt for Claude Code (Chris: paste this)

```
Read xmas/BUILD-BRIEF.md fully, then open xmas/reference-demo.html and study the recipient flow for all 7 windows.
Do not touch anything outside the xmas/ folder.
Start with Phase 0: create the folder structure, and show me the smallest change to build.py that copies xmas/public/ to dist/xmas/ without changing the quiz output. The site is static, on GitHub Pages at vibequiz.online/xmas/; there is no server and no API.
My internet is a phone hotspot with a small daily data limit, so no heavy installs; ask me before any npm install, commit, push, or merge into main.
When Phase 0 is done, show me a short summary and wait for my OK before Phase 1.
```