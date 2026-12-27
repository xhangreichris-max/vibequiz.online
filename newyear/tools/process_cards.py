"""process_cards.py: make every final card listed in tools/cards_src.json (images in newyear/cards-src/) and drop
cards that are no longer listed (the generated stand-ins) from cards.json and public/cards/.

  python -I newyear/tools/process_cards.py            new or changed images only (keeps hand-set colours)
  python -I newyear/tools/process_cards.py --force    remake all and re-suggest colours
  python -I newyear/tools/process_cards.py --scenes   remake the realistic scenes (after changing a scene block)

A new image (e.g. 17.png): add one entry to cards_src.json, run this. Card order in the gallery = list order.
"""
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NY = os.path.dirname(HERE)
SRC = os.path.join(NY, "cards-src")
CARDS = os.path.join(NY, "public", "cards")
MANIFEST = os.path.join(CARDS, "cards.json")


def main():
    force = "--force" in sys.argv
    spec = json.load(open(os.path.join(HERE, "cards_src.json"), encoding="utf-8"))["cards"]
    man = json.load(open(MANIFEST, encoding="utf-8")) if os.path.exists(MANIFEST) else {"cards": []}
    have = {c["id"] for c in man["cards"]}
    for e in spec:
        img = os.path.join(SRC, e["file"])
        if not os.path.exists(img):
            print(f"  missing {e['file']}, skipped")
            continue
        out = os.path.join(CARDS, e["id"], "card.webp")
        if "--scenes" in sys.argv and e.get("scene"):
            pass                                              # scene configs changed: remake their twinkle masks
        elif not force and e["id"] in have and os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(img):
            continue
        cmd = [sys.executable, "-I", os.path.join(HERE, "make_card.py"), img, "--id", e["id"], "--name", e["name"],
               "--relation", e["relation"], "--style", e["style"], "--fx", e["fx"]] + (["--force"] if force else [])
        if e.get("scene"):
            cmd += ["--scene", json.dumps(e["scene"])]
        subprocess.run(cmd, check=True)
    # keep only listed cards, in list order
    man = json.load(open(MANIFEST, encoding="utf-8"))
    ids = [e["id"] for e in spec]
    for c in man["cards"]:
        if c["id"] not in ids:
            shutil.rmtree(os.path.join(CARDS, c["id"]), ignore_errors=True)
            print(f"  removed {c['id']}")
    man["cards"] = sorted([c for c in man["cards"] if c["id"] in ids], key=lambda c: ids.index(c["id"]))
    # the default wrapping (Festive Loom ribbon, cloth bundle, curtain, satin) from cards_src.json; ribbon.set mirrors it
    by = {e["id"]: e for e in spec}
    for c in man["cards"]:
        w = by[c["id"]].get("wrap") or {"reveal": "ribbon", "ribbon": "satin"}
        c["wrap"] = w
        c.setdefault("ribbon", {})["set"] = w.get("ribbon", "satin") if w.get("reveal") == "ribbon" else "satin"
        if by[c["id"]].get("scene"):                         # a realistic scene: its config (photo spot, words, fx points)
            c["kind"], c["scene"], c["fx"] = "scene", by[c["id"]]["scene"], ["scene"]
        else:
            c.pop("kind", None), c.pop("scene", None)
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(man, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"{len(man['cards'])} cards in cards.json")


if __name__ == "__main__":
    main()
