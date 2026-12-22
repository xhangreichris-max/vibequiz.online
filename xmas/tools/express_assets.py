"""The Christmas Eve Express images: xmas/_ref/express/src/*.png → public/art/express/<name>.avif + .webp.

  python -I xmas/tools/express_assets.py            (build.py calls build() too)

Spec: the "express" section of xmas/data/assets.json. Writes public/art/express/manifest.json ({name: {w, h, kb}}).
Skips an item whose outputs are newer than its source. Without Pillow/AVIF or the source folder (the GitHub deploy) it
does nothing and the committed files are used.
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # xmas/
SPEC = os.path.join(ROOT, "data", "assets.json")


def _src(it, src_dir):
    """"file" is in the masters folder; "path" is relative to xmas/ (e.g. the card themes in public/art/themes/)."""
    return os.path.join(ROOT, it["path"]) if "path" in it else os.path.join(src_dir, it["file"])


def _derive(Image, it, src_dir):
    im = Image.open(_src(it, src_dir))
    im = im.convert("RGBA") if it.get("alpha") else im.convert("RGB")
    if "crop" in it:
        x0, y0, x1, y1 = it["crop"]
        im = im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))
    if it.get("bbox"):
        im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    if "mask" in it:
        # the demo's hand-cut mask, scaled to this crop (same framing, the master is just bigger)
        m = Image.open(os.path.join(ROOT, it["mask"])).convert("RGBA").getchannel("A").resize(im.size, Image.LANCZOS)
        im.putalpha(m)
    if "h" in it:
        im = im.resize((round(im.width * it["h"] / im.height), it["h"]), Image.LANCZOS)
    elif "w" in it and it["w"] < im.width:
        im = im.resize((it["w"], round(im.height * it["w"] / im.width)), Image.LANCZOS)
    if it.get("mirror"):
        wide = Image.new(im.mode, (im.width * 2, im.height))
        wide.paste(im, (0, 0))
        wide.paste(im.transpose(Image.FLIP_LEFT_RIGHT), (im.width, 0))
        im = wide
    return im


def build(verbose=True):
    try:
        from PIL import Image, features
        if not features.check("avif"):
            raise ImportError("no AVIF in Pillow")
    except ImportError as e:
        if verbose:
            print(f"  express assets: skipped ({e}); using the committed files")
        return None
    spec = json.load(open(SPEC, encoding="utf-8"))["express"]
    src_dir, out_dir = os.path.join(ROOT, spec["src"]), os.path.join(ROOT, spec["out"])
    if not os.path.isdir(src_dir):
        if verbose:
            print("  express assets: no masters here; using the committed files")
        return None
    os.makedirs(out_dir, exist_ok=True)
    man_path = os.path.join(out_dir, "manifest.json")
    man = json.load(open(man_path, encoding="utf-8")) if os.path.exists(man_path) else {}
    done = []
    for it in spec["items"]:
        src = _src(it, src_dir)
        if not os.path.exists(src) and "fallback" in it:      # e.g. the hero: the old poster, its baked button cropped off
            it = {**it, **it["fallback"]}
            src = _src(it, src_dir)
        stamp = round(os.path.getmtime(src)) + len(json.dumps(it))      # re-render when the master or the item changes
        if man.get(it["name"], {}).get("stamp") == stamp:
            continue
        im = _derive(Image, it, src_dir)
        base = os.path.join(out_dir, it["name"])
        q = it.get("q", spec["q"])
        im.save(base + ".avif", quality=q[0], speed=4)
        im.save(base + ".webp", quality=q[1], method=6)
        man[it["name"]] = {"stamp": stamp, "w": im.width, "h": im.height,
                           "kb": [round(os.path.getsize(base + e) / 1024) for e in (".avif", ".webp")]}
        done.append(it["name"])
    for gone in set(man) - {it["name"] for it in spec["items"]}:
        man.pop(gone)
    json.dump(man, open(man_path, "w", encoding="utf-8"), indent=1, sort_keys=True)
    if verbose:
        print(f"  express assets: converted {len(done)} ({', '.join(done) or 'none new'}); {len(man)} ready")
    return man


if __name__ == "__main__":
    sys.exit(0 if build() is not None else 1)
