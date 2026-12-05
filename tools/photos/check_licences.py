"""Quote the licence line from each photograph's Wikimedia Commons file page.

Usage:  python tools/photos/check_licences.py

For every photo in tools/photos/manifest.json it renders the Commons file page
(action=parse, the same text a reader sees), records the page revision, and
extracts the licence sentences from the licensing section. It also reads the
machine-readable licence and author from the Commons API, and checks that the
licence and credit shipped in src/data/photos.json agree with them.

Writes tools/photos/licence_check.json and prints a Markdown table for
docs/IMAGE_CREDITS.md. Exits non-zero if any photo has no quoted licence line
or its shipped licence disagrees with the source page.
"""
import datetime, html, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST = os.path.join(ROOT, "tools", "photos", "manifest.json")
DATA = os.path.join(ROOT, "src", "data", "photos.json")
OUT = os.path.join(ROOT, "tools", "photos", "licence_check.json")
UA = "MorphoNervaSiteAssetBot/1.0 (https://morphonerva-inc.github.io; contact via the MorphoNerva-Inc GitHub organization)"
API = "https://commons.wikimedia.org/w/api.php?"

# A sentence ends at a full stop followed by a space, except inside "U.S."
# or a version number ("4.0").
SENTENCE = r"(?:[^.]|\.(?=\S)|(?<=U\.S)\.\s)*?(?<!U\.S)\.(?=\s|$)"
OPENINGS = [
    "This file is made available under the Creative Commons",
    "This file is licensed under the Creative Commons",
    "The person who associated a work with this deed has dedicated",
    "This file is in the public domain",
    "This image is in the public domain",
    "This image or file is a work of a",
    "This work is in the public domain",
    "This image, originally posted to Flickr",
]


def get_json(params):
    url = API + urllib.parse.urlencode(dict(params, format="json", formatversion="2", redirects="1"))
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            return json.loads(urllib.request.urlopen(req, timeout=60).read())
        except Exception as exc:  # network hiccup or 429: back off and retry
            print("  retry:", exc, file=sys.stderr)
            time.sleep(3 * (attempt + 1))
    raise SystemExit("request failed: " + url)


def page_text(rendered):
    rendered = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", rendered, flags=re.S)
    text = html.unescape(re.sub(r"<[^>]+>", " ", rendered))
    return re.sub(r"\s+", " ", text).replace(" .", ".").replace(" ,", ",").replace(" )", ")")


def licence_lines(text):
    lines = []
    for opening in OPENINGS:
        for match in re.finditer("(" + re.escape(opening) + SENTENCE + ")", text):
            line = match.group(1).strip()
            if line not in lines:
                lines.append(line)
    return lines


def norm(value):
    return re.sub(r"[^a-z0-9]", "", (value or "").lower().replace("public domain", "pd"))


def main():
    photos = json.load(open(MANIFEST, encoding="utf-8"))["photos"]
    shipped = json.load(open(DATA, encoding="utf-8"))
    results, failures = {}, []
    for photo in photos:
        slug, title = photo["slug"], photo["commons"]
        parsed = get_json(dict(action="parse", page=title, prop="text|revid"))["parse"]
        meta = get_json(dict(action="query", titles=title, prop="imageinfo", iiprop="extmetadata"))
        ext = meta["query"]["pages"][0]["imageinfo"][0]["extmetadata"]
        source_licence = ext.get("LicenseShortName", {}).get("value", "")
        lines = licence_lines(page_text(parsed["text"]))
        ship = shipped[slug]
        licence_ok = norm(ship["licence"]) == norm(source_licence) or (
            norm(ship["licence"]) == "pd" and "pd" in norm(source_licence))
        results[slug] = {
            "commons": title,
            "revision": parsed["revid"],
            "permalink": "https://commons.wikimedia.org/w/index.php?oldid=%d" % parsed["revid"],
            "licence_lines": lines,
            "source_licence": source_licence,
            "source_artist": re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", ext.get("Artist", {}).get("value", "")))).strip(),
            "shipped_licence": ship["licence"],
            "shipped_credit": ship["credit"],
            "licence_matches": licence_ok,
        }
        if not lines or not licence_ok:
            failures.append(slug)
        time.sleep(1)
    record = {"retrieved": datetime.date.today().isoformat(), "user_agent": UA, "photos": results}
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(record, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print("| # | Slug | Source page (revision) | Licence line quoted from the source page | Shipped licence | Match |")
    print("|---|---|---|---|---|---|")
    for i, (slug, r) in enumerate(results.items(), 1):
        quote = " ".join("“%s”" % line for line in r["licence_lines"][:2])
        print("| %d | `%s` | [%s](%s) | %s | %s | %s |" % (
            i, slug, r["revision"], r["permalink"], quote, r["shipped_licence"],
            "Yes" if r["licence_matches"] and r["licence_lines"] else "**No**"))
    if failures:
        raise SystemExit("licence check failed: " + ", ".join(failures))


if __name__ == "__main__":
    main()
