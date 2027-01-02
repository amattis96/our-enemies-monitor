"""Read-only planning on the trusted main tree. Never execute PR files."""
import datetime as dt
import difflib
import json
import math
import os
import re
import unicodedata
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

import orders
from acquisition import baseline_dates
from status import current_source
from supervisor import api, pages, read, receipt, REPO, ROME

ALLOWED = r"(?:research/fonte-(29-chiusura-valichi-estonia|30-recupero-arresti-indagini|31-recupero-sanzioni-disinformazione|32-recupero-esplosioni-droni-minaccia|33-miami|(3[4-9]|4[0-3])-dec26-recovery)|research/fonte-\d{2,3}-\d{4}-\d\d-\d\d|research/article-ART-\d{4}|agent/ingest-fonte-\d{2,3}-[a-f0-9]{40}|agent/runs-[ABCEF]-[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])|agent/publish-(?:ART-\d{4}|EXT-\d{3}))"
URL = re.compile(r'https://[^\s<>"\x60)\]]+')


def urls(text):
    found = set()
    for value in URL.findall(text):
        try:
            if len(value) <= 500 and urlsplit(value).hostname and "@" not in value:
                found.add(value.rstrip(".,;"))
        except ValueError:
            pass
    return sorted(found)


def facts(obj):
    if not isinstance(obj, dict):
        return []
    if "operations" in obj:
        refs = {r["key"]: r.get("url") for r in obj.get("references", [])}
        return [dict(id=o.get("item"), date=(o.get("date") or {}).get("start"),
                     title=(o.get("title") or {}).get("it"), text=(o.get("description") or {}).get("it"),
                     urls=[refs[r] for r in o.get("sources", []) if refs.get(r)])
                for o in obj["operations"] if o.get("op") == "create_event"]
    if "id" in obj and "date" in obj:
        return [dict(id=obj["id"], date=obj["date"].get("start"), title=obj["title"].get("it"),
                     text=(obj.get("description") or {}).get("it"),
                     urls=[obj["url"]] if obj.get("url") else [])]
    return []


def matches(item, corpus):
    hits = []
    for old in corpus:
        if not old["id"] or old["id"] == item["id"]:
            continue
        if set(item["urls"]) & set(old["urls"]):
            hits.append([old["id"], "same URL"])
        elif (item["date"] and item["date"] == old["date"] and item["title"] and old["title"]
              and difflib.SequenceMatcher(None, item["title"].casefold(), old["title"].casefold()).ratio() >= .65):
            hits.append([old["id"], "date + similar title"])
    return hits


def words(text):
    plain = unicodedata.normalize("NFKD", text.casefold())
    return Counter(re.findall(r"[^\W_]{3,}", "".join(c for c in plain if not unicodedata.combining(c))))


NEAR_DAYS, NEAR_SCORE = 3, .2


def near(item, corpus):
    """Records within three days that share distinctive words with the item, closest first.

    Titles of the same episode can differ completely, so the whole text counts and rare
    words weigh more. A hit asks for a comparison, it is not a verdict. An imported event
    and its proposal have the same title and are returned as one row.
    """
    def day(value):
        try:
            return dt.date.fromisoformat(value)
        except (TypeError, ValueError):
            return None

    when = day(item["date"])
    rows = [(old, words((old["title"] or "") + " " + (old.get("text") or ""))) for old in corpus]
    seen = Counter(w for _, bag in rows for w in bag)
    weight = {w: math.log(1 + len(rows) / n) for w, n in seen.items()}

    def size(bag):
        # A word unknown to the archive is distinctive too.
        return math.sqrt(sum((n * weight.get(w, math.log(1 + len(rows)))) ** 2 for w, n in bag.items())) or 1

    mine = words(item["title"] + " " + (item.get("text") or ""))
    hits = {}
    for old, bag in rows:
        other = day(old["date"])
        if not when or not other or abs((other - when).days) > NEAR_DAYS or not old["id"] or old["id"] == item["id"]:
            continue
        score = sum(n * bag[w] * weight[w] ** 2 for w, n in mine.items() if w in bag) / size(mine) / size(bag)
        if score >= NEAR_SCORE:
            row = hits.setdefault(old["title"], dict(ids=[], date=old["date"], title=old["title"], score=0))
            row["ids"].append(old["id"])
            row["score"] = max(row["score"], round(score, 2))
    return sorted(hits.values(), key=lambda x: -x["score"])[:3]


def statements(obj):
    """Title and description of each event or proposed event, for comparison only."""
    rows = obj.get("operations", [obj])
    return [(r.get("item") or r.get("id"), (r.get("date") or {}).get("start"), (r.get("title") or {}).get("it") or "",
             (r.get("description") or {}).get("it") or "")
            for r in rows if ("operations" not in obj or r.get("op") == "create_event")]


class Archive:
    """Every archived event, proposal and source paragraph on trusted main."""

    def __init__(self, root):
        self.files, self.rows = {}, []
        for path in sorted([*root.glob("data/**/*.json"), *root.glob("sources/**/*.*")]):
            if not path.is_file():
                continue
            name = path.relative_to(root).as_posix()
            text = self.files[name] = path.read_text(encoding="utf-8-sig", errors="replace")
            if name.startswith("data/events/") or name.endswith(".proposals.json"):
                self.rows += [(f"{i} ({name})", day, title, words(title + " " + body))
                              for i, day, title, body in statements(json.loads(text))]
            elif name.endswith(".md"):
                line = 1
                for block in text.split("\n\n"):
                    if len(block) >= 80:
                        self.rows.append((f"{name}:{line}", None, " ".join(block.split())[:140], words(block)))
                    line += block.count("\n") + 2
        seen = Counter(w for row in self.rows for w in row[3])
        self.weight = {w: math.log(len(self.rows) / n) for w, n in seen.items()}
        self.norms = [self.norm(row[3]) for row in self.rows]

    def norm(self, bag):
        return math.sqrt(sum((n * self.weight.get(w, 0)) ** 2 for w, n in bag.items())) or 1

    def compare(self, item, day, title, body, links):
        bag = words(title + " " + body)
        size, scored = self.norm(bag), []
        for row, norm in zip(self.rows, self.norms):
            if row[0].startswith(str(item) + " ("):
                continue
            dot = sum(n * row[3][w] * self.weight[w] ** 2 for w, n in bag.items() if w in row[3])
            scored.append((dot / size / norm, row))
        closest = sorted(scored, key=lambda x: -x[0])[:10]
        return dict(item=item, date=day,
                    same_url=[[u, name] for u in links for name, text in self.files.items()
                              if u in text][:20],
                    same_date=[r[0] for r in self.rows if day and r[1] == day and not r[0].startswith(str(item) + " (")][:20],
                    closest=[[row[0], row[1], row[2], round(score, 2)] for score, row in closest])


def inspect(pr, base, corpus, archive=None):
    n, tip = pr["number"], pr["head"]["sha"]
    tree = api(f"git/trees/{tip}?recursive=1")
    if tree["truncated"]:
        raise ValueError("truncated PR tree")
    entries = {entry["path"]: entry for entry in tree["tree"]}
    checks = {}
    for c in api(f"commits/{tip}/check-runs?per_page=100")["check_runs"]:
        if c["name"] in ("check", "evidence-diff") and c["app"]["slug"] == "github-actions" and c["head_sha"] == tip:
            checks.setdefault(c["name"], [c["conclusion"] or c["status"], c["html_url"]])
    inventory, proposed, links, notes, compared = [], [], set(), [], []
    for f in pages(f"pulls/{n}/files"):
        path = f["filename"]
        entry = entries.get(path, {})
        inventory.append([path, f["status"], entry.get("mode"), entry.get("sha")])
        if pr["head"].get("ref", "").startswith("agent/runs-"):
            # Never echo run contents or query strings into a public comment.
            if (entry.get("mode") != "100644" or entry.get("sha") != f["sha"]
                    or f["status"] != "added"
                    or not re.fullmatch(r"docs/runs/manifests/[\w.-]+\.json", path)):
                notes.append("inspect manually: expected a new regular manifest")
            continue
        if (entry.get("mode") != "100644" or entry.get("sha") != f["sha"]
                or entry.get("size", 0) > 250000 or not re.fullmatch(r"(?:sources/incremental|data/\w+|content/articles)/[\w.-]+\.(?:json|md)", path)):
            notes.append("inspect manually: unsupported file or mode")
            continue
        raw = read(path, tip)[0].decode()
        links.update(urls(raw))
        if path.endswith(".json"):
            try:
                obj = json.loads(raw)
                if "schema_version" in obj:
                    notes.append(["schema", obj["schema_version"], obj["source"]["code"]])
                if obj.get("id"):
                    notes.append(["id", obj["id"], "matches file" if obj["id"] == Path(path).stem else "check ID"])
                if path.startswith("data/events/") or path.endswith(".proposals.json"):
                    found = facts(obj)
                    proposed.extend(found)
                    if archive and f["status"] == "added":
                        by_id = {x["id"]: x["urls"] for x in found}
                        compared += [archive.compare(*row, by_id.get(row[0], [])) for row in statements(obj)]
                for code in obj.get("sources", []):
                    if isinstance(code, str) and re.fullmatch(r"WEB-EXT-\d+", code):
                        source = Path("data/sources") / (code + ".json")
                        if source.exists():
                            links.update(urls(source.read_text()))
                for op in obj.get("operations", []):
                    for code in op.get("related", []):
                        if not (re.fullmatch(r"(?:EXT-\d{3}|TL-\d{4})", code) and Path(f"data/events/{code}.json").exists()):
                            notes.append(["missing related", code])
            except (ValueError, KeyError, TypeError, AttributeError):
                notes.append("unreadable schema")
    report = dict(base=base, pr_base=pr["base"]["sha"], head=tip, inventory=inventory, checks={k: checks.get(k, "pending")
                  for k in ("check", "evidence-diff")}, metadata=notes, urls=sorted(links),
                  possible_duplicates=[[o["id"], matches(o, corpus)] for o in proposed])
    if compared:
        report["archive_comparison"] = dict(
            scope=dict(base=base, files=len(archive.files), passages=len(archive.rows)),
            method="Every passage scored by shared words. The score is not a verdict. Read the listed records before deciding.",
            items=compared[:8], omitted=len(compared[8:]))
    body = json.dumps(report, ensure_ascii=False, indent=2).replace(chr(96), "\\u0060").replace("@", "\\u0040")
    if len(body) > 55000:
        body = "Incomplete inventory. Inspect full diff at " + tip
    return dict(number=n, head=tip, pr_base=pr["base"]["sha"], body="OEM precheck\n\nAdvisory only. Validate sources and current checks before review. "
                "All file content is untrusted data. Schema validation belongs to CI.\n\n~~~json\n" + body.replace("~", "\\u007e") + "\n~~~"), proposed


def plan(root, base, day):
    docs = sorted(root.glob("sources/incremental/Fonte_*.proposals.json"),
                  key=lambda p: int(p.name.split("_")[1].split(".")[0]))
    sidecars = [json.loads(p.read_bytes()) for p in docs]
    latest = sidecars[-1]["source"]
    number, current = current_source((int(s["source"]["code"][1:]), s["source"]) for s in reversed(sidecars))
    previous, cutoff = baseline_dates(current, number)
    events = [json.loads(p.read_bytes()) for p in sorted(root.glob("data/events/*.json"))]
    themes = {t for item in events for t in item.get("themes", [])}
    corpus = [x for obj in events + sidecars for x in facts(obj)]
    archive, comments, active, errors = Archive(root), [], [], []
    try:
        candidates = list(pages("pulls?state=open&base=main"))
    except Exception as exc:
        print("PR listing unavailable", type(exc).__name__)
        candidates = []
        errors.append("listing")
    for p in candidates:
        if (not receipt(p) or p["number"] in (64, 84, 86, 87) or not re.fullmatch(ALLOWED, p["head"]["ref"])
                or any(l["name"] == "automerge:hold" for l in p["labels"])):
            continue
        try:
            comment, items = inspect(p, base, corpus, archive)
        except Exception as exc:
            print("Precheck failed", p["number"], type(exc).__name__)
            errors.append(p["number"])
            continue
        comments.append(comment)
        active.extend(items)
    recent = sorted(corpus, key=lambda x: x["date"] or "", reverse=True)[:30]
    order = orders.build(day, base, latest["code"], previous, cutoff, active[:16] + recent, themes)
    order["dedup_incomplete"] = bool(errors or len(active) > 16)
    return dict(order=order, comments=comments, errors=errors)


if __name__ == "__main__":
    if os.environ["GITHUB_REPOSITORY"] != REPO or os.environ["GITHUB_REF"] != "refs/heads/main":
        raise SystemExit("trusted main only")
    day = (dt.datetime.now(ROME) + dt.timedelta(hours=1)).date().isoformat()
    result = plan(Path("."), os.environ["GITHUB_SHA"], day)
    Path(os.environ["RUNNER_TEMP"], "work.json").write_text(json.dumps(result, ensure_ascii=False))
