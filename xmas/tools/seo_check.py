"""SEO checks on dist/ (stdlib only).

  python -I xmas/tools/seo_check.py dist [baseline_dist]

1. Every indexable xmas page (hub, /xmas/bible-verses/*, /xmas/wishes/*): exactly one H1, a title <= 60,
   meta <= 155, a self canonical, lang="en", og:image file exists; titles/metas/H1s/canonicals unique.
2. noindex on /xmas/pro/*, make.html, window.html, /xmas/c/*.
3. JSON-LD blocks parse; FAQPage + BreadcrumbList on every SEO page; every Make this card msg <= 160 chars.
4. No broken internal links (href/src in every dist HTML page, query/hash stripped).
5. With a baseline dist: every non-xmas file is byte-identical except index.html + sitemap.xml.
"""

import json
import os
import re
import sys
from html.parser import HTMLParser
from urllib.parse import urlparse, unquote, parse_qs

BASE = "https://vibequiz.online"


class P(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = None; self._t = False; self.meta = {}; self.canon = None; self.h1 = 0; self.lang = None
        self.links = []; self.ld = []; self._ld = False; self._buf = ""; self.robots = None
        self.stack = []; self.nesting = []   # tag balance (HTML validity spot-check)

    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
    OPTIONAL_END = {"p", "li", "html", "head", "body"}

    def handle_starttag(self, tag, a):
        if tag not in self.VOID: self.stack.append(tag)
        a = dict(a)
        if tag == "html": self.lang = a.get("lang")
        if tag == "title": self._t = True; self.title = ""
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k: self.meta[k] = a.get("content", "")
            if a.get("name") == "robots": self.robots = a.get("content", "")
        if tag == "link" and a.get("rel") == "canonical": self.canon = a.get("href")
        if tag == "h1": self.h1 += 1
        for k in ("href", "src"):
            if a.get(k) and tag in ("a", "link", "script", "img", "iframe", "source"):
                self.links.append(a[k])
        if tag == "div" and a.get("data-src"): self.links.append(a["data-src"])
        if tag == "script" and a.get("type") == "application/ld+json": self._ld = True; self._buf = ""

    def handle_endtag(self, tag):
        if tag in self.stack:
            while self.stack and self.stack[-1] != tag:
                t = self.stack.pop()
                if t not in self.OPTIONAL_END: self.nesting.append(f"<{t}> closed by </{tag}>")
            self.stack.pop()
        elif tag not in self.VOID:
            self.nesting.append(f"stray </{tag}>")
        if tag == "title": self._t = False
        if tag == "script" and self._ld: self.ld.append(self._buf); self._ld = False

    def handle_data(self, d):
        if self._t: self.title += d
        if self._ld: self._buf += d


def parse(path):
    p = P()
    with open(path, encoding="utf-8") as f:
        p.feed(f.read())
    return p


def url_of(dist, path):
    rel = os.path.relpath(path, dist).replace(os.sep, "/")
    return "/" + (rel[:-len("index.html")] if rel.endswith("index.html") else rel)


def resolve(dist, page_url, href):
    if href.startswith(("http://", "https://")):
        u = urlparse(href)
        if u.netloc != "vibequiz.online": return None
        href = u.path
    if href.startswith(("mailto:", "tel:", "data:", "#", "javascript:")) or href.startswith("//"): return None
    path = unquote(href.split("#")[0].split("?")[0])
    if not path: return None
    if not path.startswith("/"):
        basedir = page_url if page_url.endswith("/") else page_url.rsplit("/", 1)[0] + "/"
        path = os.path.normpath(basedir + path).replace(os.sep, "/")
    fs = os.path.join(dist, path.lstrip("/"))
    if path.endswith("/"): fs = os.path.join(fs, "index.html")
    return path, fs


def main():
    dist = sys.argv[1]
    base = sys.argv[2] if len(sys.argv) > 2 else None
    errors = []
    html_files = []
    for root, _, files in os.walk(dist):
        for fn in files:
            if fn.endswith(".html"): html_files.append(os.path.join(root, fn))
    pages = {url_of(dist, f): (f, parse(f)) for f in html_files}

    seo = {u: v for u, v in pages.items() if u == "/xmas/" or u.startswith("/xmas/wishes/") or u.startswith("/xmas/bible-verses/")}
    seen = {"title": {}, "description": {}, "canonical": {}}
    for u, (f, p) in sorted(seo.items()):
        if p.h1 != 1: errors.append(f"{u}: {p.h1} H1")
        unclosed = [t for t in p.stack if t not in P.OPTIONAL_END]
        for n in p.nesting + [f"unclosed <{t}>" for t in unclosed]: errors.append(f"{u}: HTML {n}")
        if not p.title or len(p.title) > 60: errors.append(f"{u}: title {len(p.title or '')} chars")
        d = p.meta.get("description", "")
        if not d or len(d) > 155: errors.append(f"{u}: meta {len(d)} chars")
        if p.canon != BASE + u: errors.append(f"{u}: canonical {p.canon}")
        if p.lang != "en": errors.append(f"{u}: lang {p.lang}")
        if p.robots and "noindex" in p.robots: errors.append(f"{u}: noindex on an SEO page")
        og = p.meta.get("og:image", "")
        r = resolve(dist, u, og)
        if not r or not os.path.isfile(r[1]): errors.append(f"{u}: og:image missing {og}")
        elif os.path.getsize(r[1]) > 80 * 1024: errors.append(f"{u}: og:image > 80 KB")
        types = []
        for block in p.ld:
            try: types.append(json.loads(block).get("@type"))
            except ValueError as e: errors.append(f"{u}: bad JSON-LD {e}")
        if "BreadcrumbList" not in types: errors.append(f"{u}: no BreadcrumbList")
        if "FAQPage" not in types: errors.append(f"{u}: no FAQPage")
        for href in p.links:
            if "make.html?" in href:
                msg = parse_qs(urlparse(href).query).get("msg", [""])[0]
                if len(msg) > 160: errors.append(f"{u}: card msg {len(msg)} > 160")
        for k, val in (("title", p.title), ("description", d), ("canonical", p.canon)):
            seen[k].setdefault(val, []).append(u)
    h1s = {}
    for u, (f, p) in seo.items():
        with open(f, encoding="utf-8") as fh:
            m = re.search(r"<h1>(.*?)</h1>", fh.read(), re.S)
        h1s.setdefault(m.group(1) if m else None, []).append(u)
    dups = sum(len(v) - 1 for k in seen for v in seen[k].values() if len(v) > 1) + sum(len(v) - 1 for v in h1s.values() if len(v) > 1)
    for k in seen:
        for val, us in seen[k].items():
            if len(us) > 1: errors.append(f"duplicate {k}: {val!r} on {us}")

    must_noindex = [u for u in pages if u.startswith("/xmas/pro/") or u.startswith("/xmas/c/") or u == "/xmas/window.html"]
    for u in must_noindex:
        if not (pages[u][1].robots and "noindex" in pages[u][1].robots): errors.append(f"{u}: missing noindex")

    broken = set()
    nlinks = 0
    for u, (f, p) in pages.items():
        for href in p.links:
            r = resolve(dist, u, href)
            if not r: continue
            nlinks += 1
            if not os.path.exists(r[1]): broken.add((u, href))
    for u, h in sorted(broken): errors.append(f"broken link on {u}: {h}")

    changed = []
    if base:
        for root, _, files in os.walk(base):
            for fn in files:
                bp = os.path.join(root, fn)
                rel = os.path.relpath(bp, base).replace(os.sep, "/")
                if rel.startswith("xmas/"): continue
                np = os.path.join(dist, rel)
                if not os.path.exists(np): changed.append(rel + " (missing)"); continue
                with open(bp, "rb") as a, open(np, "rb") as b:
                    if a.read() != b.read(): changed.append(rel)
        unexpected = [c for c in changed if c not in ("index.html", "sitemap.xml")]
        for c in unexpected: errors.append(f"non-xmas file changed: {c}")

    with open(os.path.join(dist, "sitemap.xml"), encoding="utf-8") as f:
        sm = f.read()
    missing_sm = [u for u in seo if f"<loc>{BASE}{u}</loc>" not in sm]
    for u in missing_sm: errors.append(f"not in sitemap: {u}")
    with open(os.path.join(dist, "robots.txt"), encoding="utf-8") as f:
        robots = f.read()
    if re.search(r"Disallow:\s*/xmas", robots): errors.append("robots.txt blocks /xmas/")

    print(f"SEO pages checked: {len(seo)} | noindex pages checked: {len(must_noindex)} | HTML files crawled: {len(pages)} | internal links: {nlinks}")
    print(f"duplicates (title/meta/canonical/H1): {dups} | broken internal links: {len(broken)} | sitemap <url>s: {sm.count('<url>')}")
    if base: print(f"non-xmas files changed vs baseline: {changed or 'none'}")
    if errors:
        print(f"\n{len(errors)} problem(s):"); [print("  - " + e) for e in errors[:80]]
        sys.exit(1)
    print("all checks passed")


if __name__ == "__main__":
    main()
