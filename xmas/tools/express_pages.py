"""The Christmas Eve Express pages in dist/ (build.py calls build() after copying xmas/public/).

- express/ride/index.html: fills {{EXPRESS_SMARTLINK}} from xmas/data/site.json. The ONE approved sponsored slot
  (user, 21 Dec 2026): shown only when "express_ad" is "on" and "express_smartlink" is an https link; otherwise empty
  (the page then hides the kiosk). It is a plain link: no ad script anywhere.
Returns the sitemap URLs (the maker page joins in Phase 2).
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # xmas/


def smartlink(site):
    url = str(site.get("express_smartlink") or "").strip()
    if site.get("express_ad") != "on" or not re.fullmatch(r"https://[^\s\"'<>{}]+", url):
        return ""
    return url.replace("&", "&amp;")


def build(dist_xmas):
    with open(os.path.join(ROOT, "data", "site.json"), encoding="utf-8") as f:
        site = json.load(f)
    ride = os.path.join(dist_xmas, "express", "ride", "index.html")
    if os.path.exists(ride):
        with open(ride, encoding="utf-8") as f:
            html = f.read()
        html = html.replace("{{EXPRESS_SMARTLINK}}", smartlink(site))
        with open(ride, "w", encoding="utf-8", newline="\n") as f:
            f.write(html)
    return []
