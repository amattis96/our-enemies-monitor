"""What is known about the release of each candidate that passes the structural prefilter. Read-only.

Only structured facts count: the verdict lines of Task C on an open PR and the `assessments` of stored run
manifests. Free text is never interpreted: without a structured fact the state is `unknown`.
A negative outcome can outlive a new HEAD or a new main, a positive one never does.
"""
import datetime as dt
import hashlib
import json
import re
import subprocess

from quarantine import OWNER, PREFIX

RECHECK_DAYS = 7
PR = re.compile(r"agent/(publish|ingest-correction)-(EXT-\d{3,})")
VERDICTS = ("READY_FOR_D", "PENDING_CHECKS", "BLOCKED_EVIDENCE", "BLOCKED_HUMAN", "BLOCKED_TECHNICAL", "STALE")
OUTCOMES = ("blocked_evidence", "blocked_human", "correction_needed")
NEXT = {
    "blocked_evidence": "new evidence or a corrected record",
    "blocked_human": "excluded from this route",
    "blocked_technical": "remove the technical obstacle",
    "correction_needed": "correction of the candidate",
    "pending_review": "review in a separate run",
    "pending_checks": "checks on the current HEAD",
    "ready_for_d": "auto-merge",
    "unknown": None,
}


def seconds(stamp):
    return int(dt.datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp())


def handoffs(comments):
    """Task C handoffs of the maintainer account, newest first. An ambiguous one has no verdict."""
    found = []
    for c in comments:
        if c["user"]["login"] != OWNER or not c["body"].lstrip().startswith(PREFIX):
            continue
        lines = [line.strip().replace("`", "") for line in c["body"].splitlines()]
        heads = {m[1] for line in lines if (m := re.fullmatch(r"HEAD: ([a-f0-9]{40})", line))}
        verdicts = {m[1] for line in lines if (m := re.fullmatch(r"Verdict: (\w+)", line))}
        clear = len(heads) == len(verdicts) == 1 and verdicts <= set(VERDICTS)
        found.append(dict(at=seconds(c["created_at"]), id=c["id"], head=heads.pop() if clear else None,
                          verdict=verdicts.pop() if clear else None))
    return sorted(found, key=lambda h: (h["at"], h["id"]), reverse=True)


def same_proposal(old, new):
    """The same release on another base: the files differ only in the reviewed main commit and the date of the note."""
    def neutral(data):
        return re.sub(rb"(AI-Event: Task C; )reviewed_head=[a-f0-9]{40}; date=[\d-]{10};", rb"\1", data)
    return old is not None and new is not None and neutral(old) == neutral(new)


def release(pr, comments, read):
    """An open release or correction PR with its latest handoff, or None for any other PR."""
    match = PR.fullmatch(pr["head"]["ref"])
    if not match:
        return None
    kind, event = match.groups()
    row = dict(event=event, kind=kind, pr=pr["number"], verdict=None)
    chain = handoffs(comments)
    if kind == "publish" and chain and chain[0]["verdict"]:
        last, tip = chain[0], pr["head"]["sha"]
        since = last["at"]
        for h in chain[1:]:
            if h["verdict"] != last["verdict"]:
                break
            since = h["at"]
        path = f"data/events/{event}.json"
        current = last["head"] == tip
        row.update(verdict=last["verdict"], last=last["at"], since=since, current=current,
                   same=current or same_proposal(read(path, last["head"])[0], read(path, tip)[0]))
    return row


def unchanged_since(root, event, stamp):
    """Whether main still has the record and the cited source records read at that time. None when unknown."""
    paths = [f"data/events/{event['id']}.json", *(f"data/sources/{code}.json" for code in event.get("sources", []))]
    try:
        out = subprocess.run(["git", "-C", str(root), "log", "-1", "--format=%ct", "--", *paths],
                             capture_output=True, check=True, timeout=60).stdout.strip()
        return int(out) <= stamp if out else None
    except (OSError, subprocess.SubprocessError, ValueError):
        return None


def recorded(root):
    """Negative outcomes of stored run manifests by event, newest first."""
    found = {}
    for path in root.glob("docs/runs/manifests/C-EXT-*.json"):
        run = json.loads(path.read_bytes())
        stamp = run.get("finished_at") or run.get("started_at")
        for a in run.get("assessments") or []:
            if stamp and a["outcome"] in OUTCOMES:
                found.setdefault(a["event"], []).append(
                    dict(at=seconds(stamp), outcome=a["outcome"], blob=a["candidate_blob"]))
    return {k: sorted(rows, key=lambda r: r["at"], reverse=True) for k, rows in found.items()}


def from_release(root, event, row):
    if row["kind"] == "ingest-correction":
        return dict(state="correction_needed")
    if not row["verdict"]:
        return dict(state="pending_review")
    unchanged = unchanged_since(root, event, row["last"])
    if unchanged is None:
        return dict(state="unknown")
    if not unchanged or not row["same"]:
        return dict(state="pending_review")
    if row["verdict"].startswith("BLOCKED_"):
        return dict(state=row["verdict"].lower(), since=row["since"], last=row["last"])
    # Only the exact HEAD carries a positive or pending verdict.
    if not row["current"] or row["verdict"] == "STALE":
        return dict(state="pending_review")
    return dict(state=row["verdict"].lower())


def from_manifests(root, event, rows):
    if not rows:
        return dict(state="unknown")
    data = (root / f"data/events/{event['id']}.json").read_bytes()
    blob = hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()
    last = rows[0]
    if last["blob"] != blob or not unchanged_since(root, event, last["at"]):
        return dict(state="unknown")
    since = last["at"]
    for r in rows[1:]:
        if (r["outcome"], r["blob"]) != (last["outcome"], blob):
            break
        since = r["at"]
    return dict(state=last["outcome"], since=since, last=last["at"])


def evidence_wait(root, row, now):
    """The evidence block that still holds for an open release PR. Every doubt is no wait.

    `active` ends at the date from which the candidate may be examined again. `due` is None when no
    block holds. `lapsed` tells a block that is known to have ended from a state that could not be established.
    """
    path = root / f"data/events/{row['event']}.json"
    if not path.exists():
        return dict(active=False, lapsed=False, due=None)
    found = from_release(root, json.loads(path.read_bytes()), row)
    if found["state"] != "blocked_evidence":
        return dict(active=False, lapsed=found["state"] != "unknown", due=None)
    due = found["last"] + RECHECK_DAYS * 86400
    return dict(active=now < due, lapsed=False, due=due, since=found["since"])


def assess(root, candidates, releases, now):
    """One row per candidate. `releases` is None when the open PRs could not be read."""
    manifests = recorded(root)
    rows = []
    for event in sorted(candidates, key=lambda e: int(e["id"][4:])):
        own = sorted((r for r in releases or [] if r["event"] == event["id"]), key=lambda r: r["kind"])
        found = from_release(root, event, own[0]) if own else from_manifests(root, event, manifests.get(event["id"]))
        row = dict(event=event["id"], state=found["state"], pr=own[0]["pr"] if own else None,
                   blocked_hours=max(0, now - found["since"]) // 3600 if "since" in found else None,
                   recheck_from=None, next=NEXT[found["state"]])
        if found["state"] == "blocked_evidence":
            due = dt.datetime.fromtimestamp(found["last"] + RECHECK_DAYS * 86400, dt.timezone.utc)
            row["recheck_from"] = due.date().isoformat()
        rows.append(row)
    counts = {state: sum(r["state"] == state for r in rows) for state in NEXT}
    return dict(states=counts, items=[r for r in rows if r["state"] != "unknown"],
                open_prs_read=releases is not None)


def markdown(r):
    if r is None:
        return ["Not measured."]
    lines = ["`publishable` is a structural prefilter, not a judgement on the evidence. The state below comes only "
             "from Task C verdicts and recorded assessments. `unknown` means that no structured outcome exists, "
             "even if a run has read the candidate.", ""]
    if not r["open_prs_read"]:
        lines += ["The open PRs could not be read: their candidates may appear as `unknown`.", ""]
    lines += ["| State | Candidates |", "| --- | --: |"]
    lines += [f"| {state} | {n} |" for state, n in r["states"].items() if n]
    if r["items"]:
        lines += ["", "| Candidate | State | PR | Blocked hours | Reexamine from | Next |",
                  "| --- | --- | --- | --: | --- | --- |"]
        lines += ["| " + " | ".join(str(v) if v is not None else "-" for v in (
            i["event"], i["state"], i["pr"], i["blocked_hours"], i["recheck_from"], i["next"])) + " |"
            for i in r["items"]]
    return lines
