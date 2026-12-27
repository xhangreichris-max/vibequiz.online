"""check_order.py: the gallery order (= cards_src.json list order) mixes the kinds of card.

Kinds: realistic (a scene), light (light decorated art), dark (dark decorated art). Rules: never 3 of the same kind in
a row, 2-3 realistic scenes in the first 6, and Festive Loom / Raivat Heritage wrappings spread through the list.
  python -I newyear/tools/check_order.py     (exit 1 on a broken rule)
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
cards = json.load(open(os.path.join(HERE, "cards_src.json"), encoding="utf-8"))["cards"]


def kind(c):
    st = c["style"].split(",")
    return "realistic" if c.get("scene") else "light" if "light" in st else "dark"


def loom(c):
    w = c.get("wrap") or {}
    return w.get("ribbon") == "loom" or w.get("reveal") in ("bundle", "curtain")


ks = [kind(c) for c in cards]
bad = [i for i in range(2, len(ks)) if ks[i] == ks[i - 1] == ks[i - 2]]
first6 = ks[:6].count("realistic")
loomrun = max((len(r) for r in "".join("L" if loom(c) else "." for c in cards).split(".")), default=0)
print(" ".join(f"{c['id'][:2]}:{k[0]}{'*' if loom(c) else ''}" for c, k in zip(cards, ks)))
print(f"3 in a row: {[cards[i]['id'] for i in bad] or 'none'} · realistic in the first 6: {first6} · longest run of loom wrappings: {loomrun}")
sys.exit(1 if bad or not 2 <= first6 <= 3 or loomrun > 3 else 0)
