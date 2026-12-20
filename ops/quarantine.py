"""Conservative retirement of reviewed source and ingest PRs on trusted main."""
import datetime as dt
import json
import os
import re
import subprocess
from pathlib import Path

OWNER = "amattis96"
PREFIX = "OEM Task C | Review & Fix"
INGEST = r"agent/ingest-fonte-(\d{2,3})-[a-f0-9]{40}"
SOURCE = r"research/fonte-\d{2,3}-\d{4}-\d\d-\d\d"
BOT = "github-actions[bot]"


def eligible(p):
    return (p["number"] not in (64, 84, 86, 87) and p["base"]["ref"] == "main"
            and (p["head"]["repo"] or {}).get("full_name") == OWNER + "/our-enemies-monitor"
            and re.fullmatch(INGEST + "|" + SOURCE, p["head"]["ref"])
            and not any(l["name"] == "automerge:hold" for l in p["labels"]))


def verdict(p, comments):
    if not eligible(p):
        return None
    latest = max((c for c in comments if c["user"]["login"] == OWNER
                  and c["body"].lstrip().startswith(PREFIX)),
                 key=lambda c: (c["created_at"], c["id"]), default=None)
    if not latest:
        return None
    body = latest["body"]
    tokens = set(re.findall(r"\b(?:BLOCKED_\w+|PENDING_\w+|READY_FOR_D|STALE)\b", body))
    if tokens not in ({"BLOCKED_EVIDENCE"}, {"BLOCKED_HUMAN"}):
        return None
    if p["head"]["sha"] not in re.findall(r"\b[a-f0-9]{40}\b", body):
        return None
    since = dt.datetime.fromisoformat(latest["updated_at"].replace("Z", "+00:00")).timestamp()
    return dict(reason=tokens.pop(), since=int(since), comment=latest["id"], head=p["head"]["sha"])


def notice(v):
    return (f"OEM quarantine | {v['reason']} | HEAD {v['head']} | C comment {v['comment']} | {v['since']}\n\n"
            "Blocked for at least 48 hours. Closing without merge to release the queue. "
            "Evidence and branch retained. No publication or approval.")


def expired(v, now):
    return bool(v and now - v["since"] >= 48 * 3600)


def confirmed(p, comments):
    if p["state"] != "closed" or p.get("merged_at") or not re.fullmatch(INGEST, p["head"]["ref"]):
        return False
    v = verdict(p, comments)
    closed = dt.datetime.fromisoformat(p["closed_at"].replace("Z", "+00:00")).timestamp()
    return expired(v, closed) and any(
        c["user"]["login"] == BOT and c["body"] == notice(v)
        and dt.datetime.fromisoformat(c["created_at"].replace("Z", "+00:00")).timestamp() <= closed
        for c in comments)


def exclusions(root, closed, comments):
    result = {}
    seen = set()
    for p in sorted(closed, key=lambda x: x["number"], reverse=True):
        match = re.fullmatch(INGEST, p["head"]["ref"])
        if not match or (p["head"]["repo"] or {}).get("full_name") != OWNER + "/our-enemies-monitor":
            continue
        code = "S" + match[1]
        if code in seen or (root / f"data/sources/{code}.json").exists():
            continue
        seen.add(code)
        if not p.get("merged_at") and confirmed(p, comments(p["number"])):
            result[code] = p["number"]
    return result


def retire(number, tip):
    from supervisor import REPO, api, pages, sync_allowed

    def snapshot():
        p = api(f"pulls/{number}")
        if (not eligible(p) or p["state"] != "open" or p["head"]["sha"] != tip
                or api("commits/main")["sha"] != os.environ["GITHUB_SHA"]):
            return None, []
        comments = list(pages(f"issues/{number}/comments"))
        return verdict(p, comments), comments

    v, comments = snapshot()
    if not expired(v, dt.datetime.now(dt.timezone.utc).timestamp()):
        return
    p = api(f"pulls/{number}")
    if not sync_allowed(p["head"]["ref"], list(pages(f"pulls/{number}/files"))):
        raise ValueError("unexpected retirement inventory")

    def write(method, path, **body):
        subprocess.run(["gh", "api", "-X", method, f"repos/{REPO}/{path}", "--input", "-", "--silent"],
                       input=json.dumps(body), text=True, timeout=60, check=True)

    if not any(c["user"]["login"] == BOT and c["body"] == notice(v) for c in comments):
        write("POST", f"issues/{number}/comments", body=notice(v))
    latest, comments = snapshot()
    if latest != v or not any(c["user"]["login"] == BOT and c["body"] == notice(v) for c in comments):
        return
    write("PATCH", f"pulls/{number}", state="closed")
    closed = api(f"pulls/{number}")
    if closed["state"] != "closed" or closed["merged_at"] or closed["head"]["sha"] != tip:
        raise ValueError("retirement race")


if __name__ == "__main__":
    from supervisor import REPO, pages
    if os.environ["GITHUB_REPOSITORY"] != REPO or os.environ["GITHUB_REF"] != "refs/heads/main":
        raise SystemExit("trusted main only")
    if os.environ.get("RETIRE_PR"):
        retire(int(os.environ["RETIRE_PR"]), os.environ["RETIRE_HEAD"])
    else:
        print(json.dumps(sorted(exclusions(Path("."), pages("pulls?state=closed&base=main"),
                                           lambda n: list(pages(f"issues/{n}/comments"))))))
