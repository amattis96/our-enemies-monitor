"""Conservative retirement of reviewed source and ingest PRs on trusted main."""
import datetime as dt
import json
import os
import re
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


def block_reason(body, head):
    lines = [line.strip() for line in body.splitlines()]
    verdicts = [line for line in lines if line.lower().startswith("verdict:")]
    heads = [line for line in lines if line.lower().startswith("head:")]
    if verdicts:
        if len(verdicts) != 1 or heads != ["HEAD: " + head]:
            return None
        match = re.fullmatch(r"Verdict: (BLOCKED_EVIDENCE|BLOCKED_HUMAN)", verdicts[0])
        return match[1] if match else None
    # Backwards compatibility for unambiguous handoffs before structured verdicts.
    tokens = set(re.findall(r"\b(?:BLOCKED_\w+|PENDING_\w+|READY_FOR_D|STALE)\b", body))
    if tokens in ({"BLOCKED_EVIDENCE"}, {"BLOCKED_HUMAN"}) and head in re.findall(r"\b[a-f0-9]{40}\b", body):
        return tokens.pop()
    return None


def verdict(p, comments):
    if not eligible(p):
        return None
    head = p["head"]["sha"]
    chain = sorted((c for c in comments if c["user"]["login"] == OWNER
                    and c["body"].lstrip().startswith(PREFIX)),
                   key=lambda c: (c["created_at"], c["id"]), reverse=True)
    result = None
    for c in chain:
        reason = block_reason(c["body"], head)
        if not reason:
            break
        if result is None:
            result = dict(reason=reason, comment=c["id"], head=head)
        result["since"] = int(dt.datetime.fromisoformat(c["created_at"].replace("Z", "+00:00")).timestamp())
    return result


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


if __name__ == "__main__":
    from supervisor import REPO, pages
    if os.environ["GITHUB_REPOSITORY"] != REPO or os.environ["GITHUB_REF"] != "refs/heads/main":
        raise SystemExit("trusted main only")
    print(json.dumps(sorted(exclusions(Path("."), pages("pulls?state=closed&base=main"),
                                       lambda n: list(pages(f"issues/{n}/comments"))))))
