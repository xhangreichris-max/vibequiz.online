# Assets to make: paintings and sounds

You don't need to do everything at once. The card works without any of these files. When a file is missing, the current drawn art and synth sounds are used. Add files one window at a time and test.

**Best order:** stable → cottage → candle → shepherd → stars → glass → city.
For glass, stars and city, most of the painting sits *behind* code-drawn parts, so they matter less.

---

## How the paintings work

- Each window has **one painting**: the **warm, lit, "after"** version.
- The code makes it dark and cold at the start (darker, bluer, less colour). When the recipient finishes the interaction, it fades back to the full warm colours.
- Anything you tap (frost, glass panes, stars, candle, clouds, building windows) and the wooden window bars are **drawn by code on top**. So the painting must leave those areas plain, or they'll clash.
- The image moves a little (up to about 10 px) with finger or tilt. **Keep important things away from the outer 5% of the edges.**

### Rules for every painting

- **Size:** 1080 × 1350 px, portrait (4:5).
- **Style text:** start every prompt with this:

  > vintage hand-painted Christmas card illustration, gouache and watercolor, warm candlelight, muted jewel tones, fine paper texture, 1950s storybook style, no text, no letters, no detailed faces, no border, no frame

- **Final file:** `xmas/public/windows/<id>/bg.webp`
- **Target size:** under 250 KB. Just send me the PNG or JPG. I can resize it and convert it to WebP here; Pillow is already installed, so nothing to install.
- **Licence:** check that your AI image tool allows commercial use. Write the tool name and its licence in `ASSETS-LICENSES.md` (or tell me and I'll add it).
- If a result has text, a frame, or faces in detail, generate again.

---

## 1. Stable: `public/windows/stable/bg.webp`

**Prompt** (after the style text):
> a night-time Nativity stable seen straight on, rustic wooden stable with a snowy roof edge, warm golden light glowing from inside, silhouettes of Mary and Joseph kneeling beside a manger with soft light, a donkey resting, a huge bright Star of Bethlehem in the upper sky sending a soft beam of light down to the manger, deep blue night sky with small stars, gentle hills, calm and quiet

**Must stay plain or empty (code draws here):**
- A wooden **window cross** goes on top: one bar down the exact vertical centre, one bar across at **46% height**. Don't put the manger, a face or the star exactly on those lines. Put the star slightly left or right of centre and the manger a little below the cross.
- **Frost** covers the whole image at first, with the recipient's name cut into it at about 60% height. Nothing to leave empty for that.

## 2. Cottage: `public/windows/cottage/bg.webp`

**Prompt:**
> cozy cottage living room at Christmas Eve seen from outside through a window, a stone fireplace with a crackling fire on the left, a decorated Christmas tree with glowing coloured lights on the right, wrapped gifts under the tree, two candles on the mantelpiece, a pine garland along the top, warm amber light filling the room, wooden floor

**Must stay plain:**
- The same **window cross**: a vertical bar at the centre and a horizontal bar at 46% height. Keep the fire and the tree away from those lines; fire left of centre, tree right of centre.
- Frost covers it at first, with nothing to leave empty for that.

## 3. Candle: `public/windows/candle/bg.webp`

**Prompt:**
> view through a cottage window at night onto a snowy country lane, the lane curves from the bottom left up into the distance on the right, soft snow on the ground and on low hills, a deep blue starry sky, a few distant snowy trees, a warm cosy glow, and below the window a plain dark wooden wall

**Must stay plain or empty:**
- **The bottom 28%** must be a plain, dark brown wooden wall. Code draws the sill, the brass candlestick and the candle there.
- **The centre**, from about 40–60% across and 45–75% down, must be plain dark background. The candle and flame go there.
- **No lanterns, no people, no donkey.** Code draws five lanterns along the lane and Mary and Joseph walking.
- Code draws **window bars** at 33% and 67% across, and at 24% and 49% down. Keep things off those lines.

## 4. Shepherds: `public/windows/shepherd/bg.webp`

**Prompt:**
> a quiet hillside at night near Bethlehem, shepherds in simple robes with a crook standing on the left as small silhouettes, a flock of white sheep resting on the grass, gentle rolling hills, a deep blue night sky with faint stars and a soft golden light high above

**Must stay plain or empty:**
- **The upper 70%** must be plain night sky, with only faint stars and a soft glow. Code draws four dark clouds and **four angels** there.
- **No angels and no big clouds** in the painting.
- Shepherds and sheep go only in the **bottom 30%**.

## 5. Starry night: `public/windows/stars/bg.webp`

**Prompt:**
> a calm desert night near Bethlehem, a deep navy sky full of tiny faint stars, sand dunes in the lower part, small flat-roofed white Bethlehem houses on the right side of the horizon with a few warm lit windows, peaceful and wide

**Must stay plain or empty:**
- **The upper 80%** must be plain dark sky, with tiny faint stars only. Code draws the 8 big stars, the golden lines and the Star of Bethlehem in the centre, from about 25–75% across and 10–72% down.
- **No camels and no wise men.** Code draws three of them moving along the dunes.
- The top ridge of the dunes should be at about **82–85% height**, so the code camels walk on it.

## 6. Stained glass: `public/windows/glass/bg.webp`

The glass panes are drawn by code and cover almost the whole window. The painting is the **light seen through the glass**, so it can be soft and blurry.

**Prompt:**
> soft warm sunlight glowing through old church glass, a hazy golden and rose sky with gentle light rays, very soft and blurred, like light seen through a church window from inside, no objects, no people

**Must stay plain:**
- Everything. Keep it soft, with no clear objects; it only glows through the panes.
- The top of the window is an arch; the corners are cut off, so nothing important goes there.

## 7. City: `public/windows/city/bg.webp`

Code draws four front buildings with clickable windows. They cover the **bottom 65–90%** of the image. Only the sky shows above them.

**Prompt:**
> a snowy winter night sky over an old city, soft falling snow, a large glowing full moon on the upper right, a violet-blue sky with faint stars, very faint distant rooftops and a church spire low on the horizon

**Must stay plain:**
- **Below 35% height**, keep it simple and dark. Code buildings cover it.
- **The top 8%**: code draws a string of coloured lights across the top.

---

## Sounds (CC0 or Pixabay licence only)

**Where to find them:**
- **Pixabay:** pixabay.com/sound-effects/ (the Pixabay licence is fine).
- **Freesound:** freesound.org. Use the filter **Licence → Creative Commons 0**.

**For each sound, write in `ASSETS-LICENSES.md`:** the page link, the author, and the licence.

**Format:**
- **MP3**, mono if possible, 64–96 kbps.
- **Names:** exactly as below, all lower case.
- **Too big?** Send it to me anyway and tell me. I have no audio converter installed here, so I'll ask before installing anything.

**Budget:** under 500 KB of audio per window, including the shared sounds below.

### Shared sound effects (made once, used by all windows): `public/audio/sfx/`

| File | What | Search words | Length | Max size |
|---|---|---|---|---|
| `seal-crack.mp3` | wax seal snapping | "wax seal crack", "snap", "twig snap" | 0.3–0.6 s | 20 KB |
| `paper.mp3` | envelope / card opening | "paper unfold", "envelope open", "card paper" | 0.5–1 s | 25 KB |
| `whoosh.mp3` | soft magic light | "soft whoosh shimmer", "magic swish", "sparkle whoosh" | 1–2 s | 30 KB |
| `bells.mp3` | church bells at the end | "church bells", "bell peal", "christmas bells" | 3–5 s | 70 KB |
| `frost.mp3` | finger on frosty glass | "glass squeak", "ice scrape", "frost wipe" | 0.3–0.6 s | 15 KB |
| `match.mp3` | striking a match | "match strike", "match light" | 0.8–1.5 s | 25 KB |
| `glass.mp3` | glass light shimmer | "glass chime", "wind chime shimmer", "crystal shimmer" | 1.5–3 s | 40 KB |

### Ambient loop per window: `public/windows/<id>/audio/ambient.mp3`

- **Length:** 20–40 s, and it must loop smoothly (no click at the end).
- **Size:** at most **280 KB**.
- **Volume:** it plays quietly under the music.

| Window | Search words | Also uses |
|---|---|---|
| stable | "desert night wind", "night ambience crickets soft" | frost, whoosh |
| cottage | "fireplace crackle", "fire crackling room" | frost, whoosh |
| candle | "winter wind outside window", "snow storm window quiet" | match, whoosh |
| shepherd | "night field crickets wind", "countryside night sheep distant" | whoosh |
| stars | "desert night breeze", "quiet night wind" | glass, whoosh |
| glass | "church interior ambience", "cathedral room tone" | glass, whoosh |
| city | "snowy city night ambience", "quiet city winter night" | whoosh |

All windows also use seal-crack, paper and bells.

---

## Checklist

- [ ] stable/bg.webp
- [ ] cottage/bg.webp
- [ ] candle/bg.webp
- [ ] shepherd/bg.webp
- [ ] stars/bg.webp
- [ ] glass/bg.webp
- [ ] city/bg.webp
- [ ] 7 shared SFX in public/audio/sfx/ (4 of 7 done, round 1 on 2026-12-03)
  - [x] seal-crack.mp3
  - [x] paper.mp3
  - [x] whoosh.mp3
  - [x] bells.mp3
  - [ ] frost.mp3
  - [ ] match.mp3
  - [ ] glass.mp3
- [ ] 7 ambient loops (2 of 7 done)
  - [x] stable
  - [x] candle
  - [ ] cottage
  - [ ] shepherd
  - [ ] stars
  - [ ] glass
  - [ ] city
- [ ] Everything listed in ASSETS-LICENSES.md
