"""Delete sender uploads older than N days (default 60): photos (image, folder xmas/) and voice messages + songs
(video = audio in Cloudinary, folder xmas/audio/). Stdlib only.

  python -I xmas/tools/cloudinary_cleanup.py [--days 60] [--dry-run]
  python -I xmas/tools/cloudinary_cleanup.py --ids abc123,def456    (tests: delete just these photo ids in xmas/)
  python -I xmas/tools/cloudinary_cleanup.py --audio-ids abc123     (tests: delete just these voice / song ids)

Credentials: env CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET (GitHub Action: repo secrets). Locally, if they are not
in the environment, the repo-root .env is read. Credentials are never printed.
Cloud name: env CLOUDINARY_CLOUD_NAME, else b1zugz3r (public, it is in every image URL).
"""

import argparse
import base64
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

# (resource type, folder prefix): images and audio are separate resource types in Cloudinary
KINDS = (("image", "xmas/"), ("video", "xmas/audio/"))


def creds():
    env = dict(os.environ)
    if not (env.get("CLOUDINARY_API_KEY") and env.get("CLOUDINARY_API_SECRET")):
        p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".env")
        if os.path.isfile(p):
            with open(p, encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        env.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    key, secret = env.get("CLOUDINARY_API_KEY"), env.get("CLOUDINARY_API_SECRET")
    if not (key and secret):
        sys.exit("CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET are not set")
    return env.get("CLOUDINARY_CLOUD_NAME") or "b1zugz3r", "Basic " + base64.b64encode(f"{key}:{secret}".encode()).decode()


def call(auth, method, url):
    req = urllib.request.Request(url, method=method, headers={"Authorization": auth})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"Cloudinary {method} failed: HTTP {e.code} {e.read()[:300]!r}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=60)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--ids", default="", help="comma-separated photo ids (folder xmas/) to delete, nothing else")
    ap.add_argument("--audio-ids", default="", help="comma-separated voice / song ids (folder xmas/audio/) to delete")
    a = ap.parse_args()
    cloud, auth = creds()
    if a.audio_ids:
        ids = [x for x in a.audio_ids.split(",") if x.isalnum()]
        api = f"https://api.cloudinary.com/v1_1/{cloud}/resources/video/upload"
        q = urllib.parse.urlencode([("public_ids[]", "xmas/audio/" + x) for x in ids[:100]])
        r = {} if a.dry_run or not ids else call(auth, "DELETE", api + "?" + q)
        print(f"audio: deleted {sum(1 for v in r.get('deleted', {}).values() if v == 'deleted')} of {len(ids)} test file(s)")
        if not a.ids:
            return
    if a.ids:
        ids = [x for x in a.ids.split(",") if x.isalnum() and x.islower() or x.isdigit()]
        api = f"https://api.cloudinary.com/v1_1/{cloud}/resources/image/upload"
        q = urllib.parse.urlencode([("public_ids[]", "xmas/" + x) for x in ids[:100]])
        r = {} if a.dry_run or not ids else call(auth, "DELETE", api + "?" + q)
        print(f"image: deleted {sum(1 for v in r.get('deleted', {}).values() if v == 'deleted')} of {len(ids)} test photo(s)")
        return
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=a.days)
    for rtype, prefix in KINDS:
        clean(cloud, auth, rtype, prefix, cutoff, a.days, a.dry_run)


def clean(cloud, auth, rtype, prefix, cutoff, days, dry_run):
    api = f"https://api.cloudinary.com/v1_1/{cloud}/resources/{rtype}/upload"
    old, total, cursor = [], 0, None
    while True:
        q = {"prefix": prefix, "max_results": 500}
        if cursor:
            q["next_cursor"] = cursor
        r = call(auth, "GET", api + "?" + urllib.parse.urlencode(q))
        for res in r.get("resources", []):
            total += 1
            created = dt.datetime.strptime(res["created_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
            if created < cutoff and res["public_id"].startswith(prefix):
                old.append(res["public_id"])
        cursor = r.get("next_cursor")
        if not cursor:
            break

    print(f"{rtype}: {total} file(s) in {prefix}, {len(old)} older than {days} days")
    if dry_run or not old:
        return
    deleted = 0
    for i in range(0, len(old), 100):   # API limit: 100 ids per call
        q = urllib.parse.urlencode([("public_ids[]", pid) for pid in old[i:i + 100]])
        r = call(auth, "DELETE", api + "?" + q)
        deleted += sum(1 for v in r.get("deleted", {}).values() if v == "deleted")
    print(f"{rtype}: deleted {deleted}")

if __name__ == "__main__":
    main()
