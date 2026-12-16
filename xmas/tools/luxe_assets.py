"""Convert the redesign's image assets (xmas/_ref/assets/*.png) to AVIF + WebP at the sizes in xmas/data/assets.json.

  python -I xmas/tools/luxe_assets.py            (build.py calls build() too)

- Writes public/art/luxe/<slot>-<w>.avif/.webp (sprites: <slot>-<name>-<w>.*) and public/art/luxe/manifest.json, which
  lists what exists ({slot: {"w": [...], "ratio": h/w, "parts": {...}}}). Pages read that manifest at build time and
  fall back to the slot's CSS/SVG placeholder when a slot is missing.
- Skips a slot whose outputs are newer than its source. Needs Pillow with AVIF (Pillow >= 11.3); when Pillow or the
  source folder is missing (the GitHub deploy), it does nothing and the committed files in public/art/luxe/ are used.
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # xmas/
SRC = os.path.join(ROOT, "_ref", "assets")
SPEC = os.path.join(ROOT, "data", "assets.json")


def _trim_square(im, pad=0.04):
    """Crop a sprite cell to its visible pixels, then centre it on a transparent square with a small margin."""
    from PIL import Image
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox() or (0, 0, im.width, im.height)
    im = im.crop(box)
    side = int(max(im.size) * (1 + 2 * pad))
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    return sq


def _save(im, base, widths, q, alpha):
    from PIL import Image
    out = []
    for w in widths:
        w = min(w, im.width)
        h = round(im.height * w / im.width)
        r = im.resize((w, h), Image.LANCZOS)
        if not alpha:
            r = r.convert("RGB")
        r.save(f"{base}-{w}.avif", quality=q[0], speed=4)
        r.save(f"{base}-{w}.webp", quality=q[1], method=6)
        out.append(w)
    return sorted(set(out))


def build(verbose=True):
    try:
        from PIL import Image, features
        if not features.check("avif"):
            raise ImportError("no AVIF in Pillow")
    except ImportError as e:
        if verbose:
            print(f"  luxe assets: skipped ({e}); using the committed files")
        return None
    spec = json.load(open(SPEC, encoding="utf-8"))
    out_dir = os.path.join(ROOT, spec["out"])
    os.makedirs(out_dir, exist_ok=True)
    man_path = os.path.join(out_dir, "manifest.json")
    man = json.load(open(man_path, encoding="utf-8")) if os.path.exists(man_path) else {}
    done, missing = [], []
    for s in spec["slots"]:
        src = os.path.join(SRC, s["file"])
        if not os.path.exists(src):
            if s["slot"] not in man:
                missing.append(s["slot"])
            continue
        stamp = os.path.getmtime(src)
        if man.get(s["slot"], {}).get("src_mtime") == stamp:
            continue
        im = Image.open(src)
        if s["alpha"] and not (im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info):
            # quality gate: a cut-out slot needs real transparency (a painted checkerboard is not)
            print(f"  luxe assets: SKIPPED {s['file']}: the slot needs a transparent background and this file has none")
            if s["slot"] not in man:
                missing.append(s["slot"])
            continue
        im = im.convert("RGBA") if s["alpha"] else im.convert("RGB")
        base = os.path.join(out_dir, s["slot"])
        entry = {"src_mtime": stamp, "alpha": s["alpha"]}
        if "sprite" in s:
            sp = s["sprite"]
            cw, ch = im.width // sp["cols"], im.height // sp["rows"]
            entry["parts"] = {}
            for i, name in enumerate(sp["names"]):
                c, r = i % sp["cols"], i // sp["cols"]
                cell = _trim_square(im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)))
                entry["parts"][name] = _save(cell, f"{base}-{name}", sp["widths"], s["q"], True)
        else:
            entry["w"] = _save(im, base, s["widths"], s["q"], s["alpha"])
            entry["ratio"] = round(im.height / im.width, 4)
        man[s["slot"]] = entry
        done.append(s["slot"])
    sm = spec.get("samples")
    if sm:
        for f in sm["files"]:
            src = os.path.join(ROOT, "_ref", sm["dir"], f)
            slot = sm["name"].replace("{n}", os.path.splitext(f)[0])
            if not os.path.exists(src) or man.get(slot, {}).get("src_mtime") == os.path.getmtime(src):
                continue
            im = Image.open(src).convert("RGB")
            man[slot] = {"src_mtime": os.path.getmtime(src), "alpha": False, "ratio": round(im.height / im.width, 4),
                         "w": _save(im, os.path.join(out_dir, slot), sm["widths"], sm["q"], False)}
            done.append(slot)
    json.dump(man, open(man_path, "w", encoding="utf-8"), indent=1, sort_keys=True)
    if verbose:
        print(f"  luxe assets: converted {len(done)} ({', '.join(done) or 'none new'}); "
              f"{len(man)} ready; placeholders for {len(missing)}")
    return man


if __name__ == "__main__":
    sys.exit(0 if build() is not None else 1)
