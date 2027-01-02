"""What reached each stage of the pipeline, from trusted main and the delivery queue. Read-only."""
import datetime as dt
import json
import re
import subprocess
from zoneinfo import ZoneInfo

import readiness

PUBLISHED = ("ai_verified", "reviewed")
ROME = ZoneInfo("Europe/Rome")
FLOW_DAYS = 14
WAITING = ("publishable", "ineligible", "protected", "historical")


def load(root, pattern):
    return [json.loads(p.read_bytes()) for p in sorted(root.glob(pattern))]


def number(path):
    return int(re.search(r"Fonte_(\d+)", path.name)[1])


def brief(event):
    return f"{event['id']} ({event['date']['start']})" if event else None


def article(path):
    header = path.read_text(encoding="utf-8").split("---", 2)[1]
    status = re.search(r"(?m)^\s+status:\s*['\"]?(\w+)", header.split("\nreview:", 1)[-1])
    date = re.search(r"(?m)^date:\s*['\"]?([\d-]+)", header)
    return dict(id=path.name[:8], status=status and status[1], date=date and date[1])


def category(e):
    """Exactly one category per event. The release route is docs/automation/EVENT_RELEASE.md, step 2.

    `publishable` is a structural prefilter: it says nothing on the evidence (see readiness.py).
    """
    review, timeline = (e.get("review") or {}).get("status"), e.get("timeline_status")
    original = any(p.get("file", "").startswith("sources/original/") for p in e.get("provenance") or [])
    if timeline == "integrated":
        return "published" if review in PUBLISHED else "baseline" if original else "unclassified"
    if timeline != "pending_integration" or not re.fullmatch(r"EXT-\d{3,}", e["id"]):
        return "unclassified"
    if review == "imported_unreviewed" and original:
        return "historical"
    if review != "needs_review":
        return "unclassified"
    if int(e["id"][4:]) <= 34:
        return "protected"
    ordinary = (e.get("record_type") == "event" and e.get("evidence_level") in ("E1", "E2")
                and e["date"].get("precision") == "day" and (e.get("url") or "").startswith("https://")
                and ((e.get("evidence_note") or {}).get("it") or "").strip()
                and not e.get("known_issues") and not e.get("provenance"))
    return "publishable" if ordinary else "ineligible"


def flow(root, now):
    """Queue entries and exits per Rome day, from main's history. None when the history cannot show them."""
    def git(*args, data=None):
        return subprocess.run(["git", "-C", str(root), *args], input=data, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, check=True, timeout=120).stdout
    try:
        if git("rev-parse", "--is-shallow-repository").strip() != b"false":
            return None
        today = dt.datetime.fromtimestamp(now, ROME).date()
        days = {(today - dt.timedelta(days=i)).isoformat(): dict(entered=0, published=0, returned=0, dropped=0)
                for i in reversed(range(FLOW_DAYS))}
        log = git("log", "--first-parent", "--no-renames", "--name-only", "--format=%x1e%H %ct",
                  f"--since={now - (FLOW_DAYS + 1) * 86400}", "--", "data/events").decode()
        changes = []
        for chunk in log.split("\x1e")[1:]:
            (sha, stamp), *paths = [chunk.split("\n")[0].split(), *chunk.split("\n")[1:]]
            day = dt.datetime.fromtimestamp(int(stamp), ROME).date().isoformat()
            changes += [(day, sha, p) for p in paths if p.endswith(".json") and day in days]
        out = git("cat-file", "--batch", data="".join(f"{sha}^:{p}\n{sha}:{p}\n" for _, sha, p in changes).encode())
        states = []
        while out:
            head, out = out.split(b"\n", 1)
            size = 0 if head.endswith(b" missing") else int(head.split()[-1])
            states.append(category(json.loads(out[:size])) if size else None)
            out = out[size + 1:] if size else out
        for (day, _, _), before, after in zip(changes, states[::2], states[1::2]):
            if after in WAITING and before not in WAITING:
                days[day]["returned" if before else "entered"] += 1
            elif before in WAITING and after not in WAITING:
                days[day]["published" if after == "published" else "dropped"] += 1
        return [dict(day=day, **row) for day, row in days.items()]
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError, AttributeError):
        return None  # This report must never stop Delivery.


def release_readiness(root, candidates, releases, now):
    try:
        return readiness.assess(root, candidates, releases, now)
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None  # This report must never stop Delivery.


def current_source(newest_first):
    """The newest (number, source) that moved the searches forward.

    A recovery of older facts ends before the exhaustive cutoff that it inherits: it takes a number in the
    archive, but the next search still starts from the source before it.
    """
    for number, source in newest_first:
        cutoff = source.get("exhaustive_cutoff")
        if cutoff is None or dt.date.fromisoformat(source["coverage"]["end"]) >= dt.date.fromisoformat(cutoff):
            return number, source
    raise ValueError("no current source in the archive")


def snapshot(root, rows, now, releases=None):
    archive = sorted(root.glob("sources/incremental/Fonte_*.proposals.json"), key=number)
    codes = {p: json.loads(p.read_bytes())["source"] for p in archive}
    imported = [c["code"] for c in codes.values() if (root / f"data/sources/{c['code']}.json").is_file()]
    waiting = [c["code"] for c in codes.values() if c["code"] not in imported]
    latest = codes[archive[-1]] if archive else {}
    current = current_source((number(p), codes[p]) for p in reversed(archive))[1] if archive else {}
    by_category = {name: [] for name in ("baseline", "published", *WAITING, "unclassified")}
    for event in load(root, "data/events/*.json"):
        by_category[category(event)].append(event)
    published = by_category["published"]
    pending = by_category["publishable"] + by_category["ineligible"]
    articles = [article(p) for p in root.glob("content/articles/ART-????.it.md")]
    released = [x for x in articles if x["status"] in PUBLISHED]
    deploy = rows.get("deploy", {})
    blocks = [dict(item=key, status=row["status"], hours=max(0, now - row.get("since", now)) // 3600,
                   reason=row.get("reason", "")[:160])
              for key, row in rows.items() if row.get("severity") in ("failed", "pending", "gap")]
    return dict(
        last_source_archived=latest.get("code"), last_source_imported=imported[-1] if imported else None,
        sources_waiting=waiting, last_candidate=brief(max(pending, key=lambda e: e["id"], default=None)),
        events={name: len(found) for name, found in by_category.items()},
        candidates_waiting=sum(len(by_category[name]) for name in WAITING), flow=flow(root, now),
        readiness=release_readiness(root, by_category["publishable"], releases, now),
        last_published_event=brief(max(published, key=lambda e: (e["date"]["start"], e["id"]), default=None)),
        published_events=len(published),
        last_published_article=max(released, key=lambda x: x["id"], default={}).get("id"),
        drafts_waiting=sorted(x["id"] for x in articles if x["status"] == "needs_review"),
        site=dict(status=deploy.get("status"), commit=deploy.get("sha")),
        exhaustive_cutoff=current.get("exhaustive_cutoff"), targeted_until=(current.get("coverage") or {}).get("end"),
        blocks=sorted(blocks, key=lambda b: -b["hours"]))


def markdown(s):
    def many(values):
        return f"{len(values)} ({values[0]} to {values[-1]})" if len(values) > 1 else ", ".join(values) or "0"
    table = [("Last source archived", s["last_source_archived"]), ("Last source imported", s["last_source_imported"]),
             ("Sources waiting for import", many(s["sources_waiting"])), ("Last candidate event", s["last_candidate"]),
             ("Events in data/", sum(s["events"].values())),
             ("Candidates waiting", f"{s['candidates_waiting']} (" + ", ".join(
                 f"{s['events'][name]} {name}" for name in WAITING) + ")"),
             ("Baseline events", s["events"]["baseline"]), ("Unclassified events", s["events"]["unclassified"]),
             ("Latest published event by date", s["last_published_event"]),
             ("Incremental events published", s["published_events"]),
             ("Last published article", s["last_published_article"]), ("Drafts waiting", many(s["drafts_waiting"])),
             ("Site", f"{s['site']['status']} at {(s['site']['commit'] or '')[:8]}"),
             ("Exhaustive coverage until", s["exhaustive_cutoff"]), ("Targeted searches until", s["targeted_until"])]
    lines = ["## Pipeline status", "", "| Stage | Value |", "| --- | --- |"]
    lines += [f"| {name} | {value if value not in (None, '') else 'none'} |" for name, value in table]
    lines += ["", "### Release readiness of the `publishable` candidates", "", *readiness.markdown(s["readiness"])]
    lines += ["", "### Queue per day (Europe/Rome)", ""]
    if s["flow"] is None:
        lines += ["Not measured: this checkout does not have the full history."]
    else:
        lines += ["| Day | Entered | Published | Returned | Dropped | Net |", "| --- | --: | --: | --: | --: | --: |"]
        lines += [f"| {d['day']} | {d['entered']} | {d['published']} | {d['returned']} | {d['dropped']} | "
                  f"{d['entered'] + d['returned'] - d['published'] - d['dropped']} |" for d in s["flow"]]
    if s["blocks"]:
        lines += ["", "| Open item | Status | Hours | Reason |", "| --- | --- | --- | --- |"]
        lines += [f"| {b['item'][:60]} | {b['status']} | {b['hours']} | {b['reason'].replace('|', '/') or '-'} |" for b in s["blocks"]]
    return "\n".join(lines) + "\n"
