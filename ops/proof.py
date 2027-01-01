"""Pin public response bodies to the exact Pages build. No credentials."""
import hashlib
import json
import re
import sys
import time
import urllib.error
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

SITE = "https://amattis96.github.io/our-enemies-monitor/"


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.lang = None
        self.links = set()
        self.words = []
        self.feed(data.decode())

    def handle_starttag(self, tag, attrs):
        if tag == "html":
            self.lang = dict(attrs).get("lang")
        if tag == "a":
            self.links.add(dict(attrs).get("href") or "")

    def handle_data(self, data):
        self.words.append(data)

    def includes(self, title):
        return " ".join(title.split()) in " ".join(" ".join(self.words).split())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def build(root, sha, events):
    files = {}

    def add(path):
        data = (root / path / "index.html" if path.endswith("/") else root / path).read_bytes()
        files[path] = digest(data)
        return data

    if json.loads(add("data/v1/index.json"))["commit"] != sha:
        raise ValueError("wrong revision")
    add("data/v1/manifest.json")
    withheld = {x["id"] for x in json.loads(add("data/v1/withheld.json"))}
    timeline = Page(add("timeline/"))
    csv = add("data/v1/events.csv").decode()
    states = {}
    for item in events:
        key = item["id"]
        if not re.fullmatch(r"EXT-\d+", key):
            raise ValueError("unexpected event ID")
        linked = any(url.endswith("/events/" + key + "/") for url in timeline.links)
        exported = bool(re.search(r'(?m)^"?' + key + r'"?[,;]', csv.lstrip("\ufeff")))
        package = "data/v1/records/" + key + ".json"
        if key in withheld:
            if linked or exported or (root / package).exists() or (root / "events" / key / "index.html").exists():
                raise ValueError("withheld event exposed")
            states[key] = "withheld"
        else:
            record = json.loads(add(package))["record"]
            if not (linked and exported and record["id"] == key and record["date"] == item["date"]
                    and record["title"]["it"] == item["title"]["it"] and timeline.includes(item["title"]["it"])):
                raise ValueError("event projection mismatch: " + key)
            states[key] = "integrated"
    for article in json.loads(add("data/v1/articles.json"))["articles"]:
        key = article["id"]
        if not re.fullmatch(r"(?:ART|POL)-\d{4}", key):
            raise ValueError("unexpected article ID")
        for lang, prefix in [("it", ""), ("en", "en/")]:
            path = prefix + "articles/" + key + "/"
            page = Page(add(path))
            if page.lang != lang or not page.includes(article["title"][lang]) or lang not in article["markdown"]:
                raise ValueError("incomplete article: " + path)
    return {"sha": sha, "files": files, "events": states}


def fetch(path):
    if not re.fullmatch(r"[a-zA-Z0-9_./-]+", path) or ".." in path or path.startswith("/"):
        raise ValueError("invalid path")
    url = SITE + path
    with urllib.request.urlopen(urllib.request.Request(url, headers={"Cache-Control": "no-cache"}), timeout=15) as response:
        if response.url != url or response.status != 200:
            raise ValueError("unexpected redirect or status")
        return response.read()


def verify(proof, sha, get=fetch, delays=(5, 15, 45)):
    files = proof["files"]
    if proof["sha"] != sha or not {"data/v1/index.json", "data/v1/articles.json", "timeline/"}.issubset(files):
        raise ValueError("stale or incomplete build receipt")
    results = {}
    deadline = time.monotonic() + 480
    for delay in (0, *delays):
        if delay:
            if all(value == "verified" for value in results.values()):
                break
            time.sleep(delay)
        for path, expected in files.items():
            if results.get(path) == "verified":
                continue
            if time.monotonic() >= deadline:
                results.setdefault(path, "timeout")
                continue
            try:
                results[path] = "verified" if digest(get(path)) == expected else "mismatch"
            except urllib.error.HTTPError as error:
                results[path] = f"HTTP_{error.code}"
                error.close()
            except (OSError, ValueError) as error:
                results[path] = type(error).__name__
        if time.monotonic() >= deadline:
            break
    return results


if __name__ == "__main__":
    events = [json.loads(p.read_bytes()) for p in Path("data/events").glob("EXT-*.json")]
    print(json.dumps(build(Path("web/dist"), sys.argv[1], events)))
