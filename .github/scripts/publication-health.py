"""Read-only delivery checks for the trusted main snapshot and the public site."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.request

SITE = "https://amattis96.github.io/our-enemies-monitor/"
UTC = dt.timezone.utc


def gh(path, *, paginated=False):
    args = ["gh", "api"]
    if paginated:
        args += ["--paginate", "--slurp"]
    value = json.loads(subprocess.check_output([*args, path], text=True))
    return [item for page in value for item in page] if paginated else value


def current_main(repo):
    return gh(f"repos/{repo}/commits/main")["sha"]


def get_live(path, sha):
    # Only local build paths / known OEM paths; no external URLs from records.
    if not re.fullmatch(r"[a-zA-Z0-9_./-]+", path) or ".." in path.split("/"):
        raise ValueError(f"Invalid public path: {path}")
    req = urllib.request.Request(
        SITE + path + "?oem_revision=" + sha,
        headers={"Cache-Control": "no-cache", "User-Agent": "OEM-publication-health/1.0"},
    )
    with urllib.request.urlopen(req, timeout=30) as response:
        if not response.geturl().startswith(SITE):
            raise ValueError("Unexpected redirect outside the public site")
        if response.status != 200:
            raise ValueError(f"HTTP {response.status}")
        return response.read()


def same_bytes(path, expected, sha):
    error = "content differs"
    for attempt in range(3):
        try:
            actual = get_live(path, sha)
            if hashlib.sha256(actual).digest() == hashlib.sha256(expected).digest():
                return None
            error = "content digest differs from trusted build"
        except (OSError, ValueError) as exc:
            error = str(exc)
        if attempt < 2:
            time.sleep(8)
    return error


def day_age(value, now):
    return (now.date() - dt.date.fromisoformat(value)).days


def report(repo, sha, dist):
    now = dt.datetime.now(UTC)
    lines = [f"### Publication health: `{sha}`", ""]
    failures = []
    notices = []
    index = json.loads((dist / "data/v1/index.json").read_text())
    manifest = json.loads((dist / "data/v1/manifest.json").read_text())
    articles = json.loads((dist / "data/v1/articles.json").read_text())["articles"]
    if index["commit"] != sha or manifest["commit"] != sha:
        raise ValueError("Trusted build does not match the checked-out main commit")

    for path in ["data/v1/index.json", "data/v1/manifest.json", "data/v1/articles.json", "data/v1/events.json"]:
        error = same_bytes(path, (dist / path).read_bytes(), sha)
        if error:
            failures.append(f"{path}: {error}")
            # Do not generate dozens of requests against an outdated deployment.
            if path == "data/v1/index.json":
                break

    if not failures:
        for article in articles:
            article_id = article["id"]
            if not re.fullmatch(r"ART-[0-9]{4}", article_id):
                raise ValueError(f"Unexpected article ID {article_id}")
            for lang, prefix in [("it", ""), ("en", "en/")]:
                md = f"articles/{article_id}.{lang}.md"
                page = f"{prefix}articles/{article_id}/"
                if not (dist / md).is_file():
                    continue
                error = same_bytes(md, (dist / md).read_bytes(), sha)
                if error:
                    failures.append(f"{md}: {error}")
                try:
                    html = get_live(page, sha)
                    if article_id.encode() not in html:
                        failures.append(f"{page}: expected article ID not found")
                except (OSError, ValueError) as exc:
                    failures.append(f"{page}: {exc}")
    freshness = index["freshness"]
    latest_article = max((a["date"] for a in articles), default=None)
    latest_source = freshness.get("latest_archived_source")
    latest_event = freshness.get("latest_public_event_date")
    lines += [
        f"- Published articles: {len(articles)}; latest: {latest_article}",
        f"- Latest archived source: {latest_source}",
        f"- Latest public event: {latest_event}",
        f"- Published/withheld counts: {index['projection']}",
    ]

    # These are service-level delivery alarms, not evidence that a task failed
    # or that a quiet news interval contains undiscovered material.
    if not latest_article or day_age(latest_article, now) > 4:
        failures.append("No new public editorial within the four-day delivery target")
    if not latest_source or day_age(latest_source["created_at"], now) > 3:
        failures.append("No new archived source within the three-day delivery target")
    if latest_event and day_age(latest_event, now) > 7:
        failures.append("Public timeline is older than its seven-day delivery target")

    pending = []
    for sidecar in sorted(Path("sources/incremental").glob("Fonte_*.proposals.json")):
        source = json.loads(sidecar.read_text())["source"]
        code = source["code"]
        if not re.fullmatch(r"S[0-9]{2,3}", code):
            raise ValueError("Unexpected source ID")
        record = Path("data/sources") / f"{code}.json"
        registered = record.is_file() and source["file"] in json.loads(record.read_text()).get("files", [])
        if not registered:
            pending.append((code, source["created_at"]))
    lines.append(f"- Archived sidecars awaiting ingestion: {len(pending)}")
    if pending:
        oldest = min(pending, key=lambda x: x[1])
        lines.append(f"- Oldest pending sidecar: {oldest[0]} ({oldest[1]})")
        if day_age(oldest[1], now) > 2:
            failures.append(f"Ingest backlog exceeds two days: {oldest[0]}")

    prs = gh(f"repos/{repo}/pulls?state=open&base=main&per_page=100", paginated=True)
    for pr in prs:
        head = pr["head"]
        if (head.get("repo") or {}).get("full_name") != repo:
            continue
        if not head["ref"].startswith(("research/", "agent/ingest-", "agent/publish-ART-")):
            continue
        age = (now - dt.datetime.fromisoformat(pr["created_at"].replace("Z", "+00:00"))).total_seconds() / 3600
        lines.append(f"- PR #{pr['number']}: {age:.1f}h open")
        if age > 48:
            failures.append(f"Content PR #{pr['number']} has remained open over 48 hours")
    lines += ["", "Delivery targets measure published artifacts, not individual ChatGPT run status."]
    if current_main(repo) != sha:
        lines += ["", "Main advanced during observation; result superseded. The next check evaluates the new revision."]
        return lines, []
    if failures:
        lines += ["", "### Delivery alarms", *[f"- {item}" for item in failures]]
    else:
        lines += ["", "All delivery checks passed."]
    return lines, failures


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", type=Path, default=Path("web/dist"))
    args = parser.parse_args()
    sha = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Invalid snapshot SHA")
    lines, failures = report(os.environ["GITHUB_REPOSITORY"], sha, args.dist)
    result = "\n".join(lines) + "\n"
    print(result)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as out:
            out.write(result)
    return int(bool(failures))


if __name__ == "__main__":
    sys.exit(main())
