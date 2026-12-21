"""Read-only planning on the trusted main tree. Never execute PR files."""
import datetime as dt
import difflib
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

import orders
from acquisition import baseline_dates
from supervisor import api, pages, read, receipt, REPO, ROME

ALLOWED = r"(?:research/fonte-\d{2,3}-\d{4}-\d\d-\d\d|research/article-ART-\d{4}|agent/ingest-fonte-\d{2,3}-[a-f0-9]{40}|agent/runs-[ABCEF]-[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])|agent/publish-(?:ART-\d{4}|EXT-\d{3}))"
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
                     title=(o.get("title") or {}).get("it"),
                     urls=[refs[r] for r in o.get("sources", []) if refs.get(r)])
                for o in obj["operations"] if o.get("op") == "create_event"]
    if "id" in obj and "date" in obj:
        return [dict(id=obj["id"], date=obj["date"].get("start"), title=obj["title"].get("it"),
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


def inspect(pr, base, corpus):
    n, tip = pr["number"], pr["head"]["sha"]
    tree = api(f"git/trees/{tip}?recursive=1")
    if tree["truncated"]:
        raise ValueError("truncated PR tree")
    entries = {entry["path"]: entry for entry in tree["tree"]}
    checks = {}
    for c in api(f"commits/{tip}/check-runs?per_page=100")["check_runs"]:
        if c["name"] in ("check", "evidence-diff") and c["app"]["slug"] == "github-actions" and c["head_sha"] == tip:
            checks.setdefault(c["name"], [c["conclusion"] or c["status"], c["html_url"]])
    inventory, proposed, links, notes = [], [], set(), []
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
                    proposed.extend(facts(obj))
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
    previous, cutoff = baseline_dates(latest, int(latest["code"][1:]))
    events = [json.loads(p.read_bytes()) for p in sorted(root.glob("data/events/*.json"))]
    themes = {t for item in events for t in item.get("themes", [])}
    corpus = [x for obj in events + sidecars for x in facts(obj)]
    comments, active, errors = [], [], []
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
            comment, items = inspect(p, base, corpus)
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
