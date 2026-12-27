"""What reached each stage of the pipeline, from trusted main and the delivery queue. Read-only."""
import json
import re

PUBLISHED = ("ai_verified", "reviewed")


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


def snapshot(root, rows, now):
    archive = sorted(root.glob("sources/incremental/Fonte_*.proposals.json"), key=number)
    codes = {p: json.loads(p.read_bytes())["source"] for p in archive}
    imported = [c["code"] for c in codes.values() if (root / f"data/sources/{c['code']}.json").is_file()]
    waiting = [c["code"] for c in codes.values() if c["code"] not in imported]
    latest = codes[archive[-1]] if archive else {}
    events = load(root, "data/events/EXT-*.json")
    # EXT-001 to EXT-034 follow the protected Fonte_09 decisions, not the release route.
    route = [e for e in events if int(e["id"][4:]) > 34]
    published = [e for e in events if e["review"]["status"] in PUBLISHED and e["timeline_status"] == "integrated"]
    pending = [e for e in route if e["review"]["status"] == "needs_review"]
    articles = [article(p) for p in root.glob("content/articles/ART-????.it.md")]
    released = [x for x in articles if x["status"] in PUBLISHED]
    deploy = rows.get("deploy", {})
    blocks = [dict(item=key, status=row["status"], hours=max(0, now - row.get("since", now)) // 3600,
                   reason=row.get("reason", "")[:160])
              for key, row in rows.items() if row.get("severity") in ("failed", "pending", "gap")]
    return dict(
        last_source_archived=latest.get("code"), last_source_imported=imported[-1] if imported else None,
        sources_waiting=waiting, last_candidate=brief(max(pending, key=lambda e: e["id"], default=None)),
        candidates_waiting=len(pending), protected_candidates=sum(
            e["review"]["status"] == "needs_review" for e in events) - len(pending),
        last_published_event=brief(max(published, key=lambda e: (e["date"]["start"], e["id"]), default=None)),
        published_events=len(published),
        last_published_article=max(released, key=lambda x: x["id"], default={}).get("id"),
        drafts_waiting=sorted(x["id"] for x in articles if x["status"] == "needs_review"),
        site=dict(status=deploy.get("status"), commit=deploy.get("sha")),
        exhaustive_cutoff=latest.get("exhaustive_cutoff"), targeted_until=(latest.get("coverage") or {}).get("end"),
        blocks=sorted(blocks, key=lambda b: -b["hours"]))


def markdown(s):
    def many(values):
        return f"{len(values)} ({values[0]} to {values[-1]})" if len(values) > 1 else ", ".join(values) or "0"
    table = [("Last source archived", s["last_source_archived"]), ("Last source imported", s["last_source_imported"]),
             ("Sources waiting for import", many(s["sources_waiting"])), ("Last candidate event", s["last_candidate"]),
             ("Candidates waiting for release", f"{s['candidates_waiting']}, plus {s['protected_candidates']} protected"),
             ("Latest published event by date", s["last_published_event"]),
             ("Incremental events published", s["published_events"]),
             ("Last published article", s["last_published_article"]), ("Drafts waiting", many(s["drafts_waiting"])),
             ("Site", f"{s['site']['status']} at {(s['site']['commit'] or '')[:8]}"),
             ("Exhaustive coverage until", s["exhaustive_cutoff"]), ("Targeted searches until", s["targeted_until"])]
    lines = ["## Pipeline status", "", "| Stage | Value |", "| --- | --- |"]
    lines += [f"| {name} | {value if value not in (None, '') else 'none'} |" for name, value in table]
    if s["blocks"]:
        lines += ["", "| Open item | Status | Hours | Reason |", "| --- | --- | --- | --- |"]
        lines += [f"| {b['item'][:60]} | {b['status']} | {b['hours']} | {b['reason'].replace('|', '/') or '-'} |" for b in s["blocks"]]
    return "\n".join(lines) + "\n"
