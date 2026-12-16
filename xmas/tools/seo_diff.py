"""SEO guardrail: compare the SEO-relevant parts of every /xmas page between two builds.

  python -I xmas/tools/seo_diff.py <old dist/xmas> <new dist/xmas>

For each index.html in either tree it compares: title, meta description, robots, canonical, hreflang, every og:* and
twitter:* tag, the Pinterest tag, the JSON-LD blocks (parsed, so whitespace doesn't count), the H1s, and the internal
/xmas/ links (it reports links that disappeared). Exit 1 if anything that must stay the same changed.
Visible text (word count) is reported for information only.
"""

import json
import os
import re
import sys
from html.parser import HTMLParser


class Seo(HTMLParser):
    def __init__(self):
        super().__init__()
        self.f, self.ld, self.h1, self.links, self.words = {}, [], [], set(), 0
        self._ld = self._t = self._h1 = self._skip = 0
        self._buf = ""

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag == "title":
            self._t = 1; self.f["title"] = ""
        elif tag == "meta":
            k = a.get("name") or a.get("property")
            if k and (k in ("description", "robots", "p:domain_verify") or k.startswith(("og:", "twitter:"))):
                self.f[k] = a.get("content", "")
        elif tag == "link" and a.get("rel") in ("canonical", "alternate"):
            self.f.setdefault("link:" + a["rel"], []).append((a.get("href"), a.get("hreflang")))
        elif tag == "script":
            self._skip += 1
            if a.get("type") == "application/ld+json":
                self._ld, self._buf = 1, ""
        elif tag in ("style", "svg", "noscript"):
            self._skip += 1
        elif tag == "h1":
            self._h1 = 1; self.h1.append("")
        elif tag == "a" and a.get("href", "").startswith("/xmas/"):
            self.links.add(a["href"].split("#")[0].split("?")[0])

    def handle_endtag(self, tag):
        if tag == "title":
            self._t = 0
        elif tag == "script":
            self._skip -= 1
            if self._ld:
                self._ld = 0; self.ld.append(json.loads(self._buf))
        elif tag in ("style", "svg", "noscript"):
            self._skip -= 1
        elif tag == "h1":
            self._h1 = 0

    def handle_data(self, d):
        if self._ld:
            self._buf += d
        if self._t:
            self.f["title"] += d
        if self._h1:
            self.h1[-1] += d
        if not self._skip:
            self.words += len(re.findall(r"\w+", d))


def read(root):
    out = {}
    for dp, _, fs in os.walk(root):
        if "index.html" in fs:
            rel = os.path.relpath(dp, root).replace(os.sep, "/")
            p = Seo(); p.feed(open(os.path.join(dp, "index.html"), encoding="utf-8").read())
            p.h1 = [" ".join(h.split()) for h in p.h1]
            out["/xmas/" + ("" if rel == "." else rel + "/")] = p
    return out


def main(old_root, new_root):
    old, new = read(old_root), read(new_root)
    bad = 0
    for path in sorted(set(old) | set(new)):
        if path not in new:
            print(f"✗ {path}: page MISSING in the new build"); bad += 1; continue
        if path not in old:
            print(f"+ {path}: new page"); continue
        a, b = old[path], new[path]
        probs = []
        for k in sorted(set(a.f) | set(b.f)):
            if a.f.get(k) != b.f.get(k):
                probs.append(f"{k}: {a.f.get(k)!r} → {b.f.get(k)!r}")
        if a.ld != b.ld:
            probs.append("JSON-LD changed")
        if a.h1 != b.h1:
            probs.append(f"H1: {a.h1} → {b.h1}")
        lost = sorted(a.links - b.links)
        if lost:
            probs.append(f"internal links lost: {lost}")
        info = f"words {a.words} → {b.words}, /xmas links {len(a.links)} → {len(b.links)}"
        if probs:
            bad += 1
            print(f"✗ {path} ({info})"); [print("    " + x) for x in probs]
        else:
            print(f"✓ {path} ({info})")
    print(f"\n{len(new)} pages, {bad} with SEO changes")
    return bad


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(1 if main(sys.argv[1], sys.argv[2]) else 0)
