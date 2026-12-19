"""Main-only reconciliation. GitHub artifacts and refs are the source of truth."""
import base64
import datetime as dt
import io
import json
import os
import re
import subprocess
import zipfile
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

from proof import verify

REPO = "amattis96/our-enemies-monitor"
STATE = "automation/oem-state"
FILE = "docs/automation/queue.json"
NOW = dt.datetime.now(dt.timezone.utc)
ROME = ZoneInfo("Europe/Rome")


def api(path, body=None, raw=False, missing=False):
    args = ["gh", "api", "repos/" + REPO + "/" + path]
    if body is not None:
        args += ["--method", "PUT" if path.startswith("contents/") else "POST", "--input", "-"]
    result = subprocess.run(args, input=json.dumps(body).encode() if body is not None else None,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
    if result.returncode:
        if missing and b"HTTP 404" in result.stderr:
            return None
        raise RuntimeError(f"{path.split('?')[0]} {result.stderr.decode()[:160]}")
    if raw:
        return result.stdout
    return json.loads(result.stdout) if result.stdout.strip() else {}


def pages(path):
    for i in range(1, 101):
        batch = api(path + ("&" if "?" in path else "?") + f"per_page=100&page={i}")
        yield from batch
        if len(batch) < 100:
            return
    raise ValueError("pagination limit")


def read(path, ref):
    data = api(f"contents/{path}?ref={quote(ref, safe='')}", missing=True)
    if data is None:
        return None, None
    if data["type"] != "file" or data["encoding"] != "base64":
        raise ValueError("unexpected content type")
    return base64.b64decode(data["content"]), data["sha"]


def artifact(run, name, filename):
    artifacts = api(f"actions/runs/{run}/artifacts?per_page=100")["artifacts"]
    matches = [a for a in artifacts if a["name"] == name and not a["expired"]]
    if len(matches) != 1:
        raise ValueError("missing or ambiguous receipt: " + name)
    data = api(f"actions/artifacts/{matches[0]['id']}/zip", raw=True)
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if archive.getinfo(filename).file_size > 2_000_000:
            raise ValueError("oversized receipt")
        return json.loads(archive.read(filename))


def pending(root):
    for path in sorted((root / "sources/incremental").glob("Fonte_*.proposals.json"),
                       key=lambda p: int(p.name.split("_")[1].split(".")[0])):
        source = json.loads(path.read_bytes())["source"]
        code = source["code"]
        if not re.fullmatch(r"S\d{2,3}", code):
            raise ValueError("source code")
        target = root / f"data/sources/{code}.json"
        item = json.loads(target.read_bytes()) if target.exists() else {}
        if item.get("type") != "corpus_document" or source["file"] not in item["files"]:
            return code


def staged(branch, base, head):
    candidate = api("commits/" + head)
    msg = candidate["commit"]["message"]
    trailer = re.search(r"(?m)^Staging-Run: https://github.com/" + REPO +
                        r"/actions/runs/(\d+)/attempts/(\d+)$", msg)
    if ([p["sha"] for p in candidate["parents"]] != [base] or
            "Staging-Base: " + base not in msg.splitlines() or not trailer):
        raise ValueError("unbound staging commit")
    run, attempt = trailer.groups()
    path = f"actions/runs/{run}/attempts/{attempt}"
    info = api(path)
    if (info["path"] != ".github/workflows/stage-ingest.yml" or info["head_branch"] != "main"
            or info["conclusion"] != "success" or info["event"] not in ("workflow_run", "workflow_dispatch")):
        raise ValueError("untrusted staging run")
    jobs = api(path + "/jobs")["jobs"]
    if {j["name"] for j in jobs if j["conclusion"] == "success"} != {"prepare", "publish"}:
        raise ValueError("staging jobs")
    manifest = artifact(run, "osint-ingest-candidate", "manifest.json")
    if (manifest["head"], manifest["base"], manifest["branch"]) != (head, base, branch):
        raise ValueError("staging manifest mismatch")
    files = candidate["files"]
    if not files or len(files) >= 300:
        raise ValueError("empty or truncated staging diff")
    for f in files:
        if f["status"] != "added" or not re.fullmatch(r"data/[a-z_]+/[\w-]+\.json", f["filename"]):
            raise ValueError("unexpected staging path or edit")
        value = json.loads(read(f["filename"], head)[0])
        if value["review"]["status"] != "needs_review" or value["provenance"] != []:
            raise ValueError("invalid candidate")
    return run


def receipt(pr, repo=REPO):
    return (pr["base"]["ref"] == "main" and (pr["head"]["repo"] or {}).get("full_name") == repo)


def reserve(old, now):
    if old.get("attempts", 0) >= 3:
        return "exhausted"
    if old.get("next", 0) > now:
        return "backoff"
    old["attempts"] = old.get("attempts", 0) + 1
    old["next"] = now + 1800 * 2 ** (old["attempts"] - 1)
    return "reserved"


class Supervisor:
    def __init__(self, base, root=Path(".")):
        self.base, self.root = base, root
        self.errors, self.rows = [], {}
        self.now = int(NOW.timestamp())
        self.prs = [p for p in pages("pulls?state=open&base=main") if receipt(p)]
        self.refs = {x["name"]: x["commit"]["sha"] for x in pages("branches")}
        if self.refs["main"] != base:
            raise ValueError("main changed before scan")
        if STATE not in self.refs:
            api("git/refs", {"ref": "refs/heads/" + STATE, "sha": base})
        data, self.blob = read(FILE, STATE)
        self.old = json.loads(data)["queue"] if data else {}

    def record(self, key, status, failure=False, **fields):
        self.rows[key] = dict(status=status, **fields)
        if failure:
            self.errors.append(key)

    def guard(self, key, action):
        try:
            action()
        except Exception as exc:
            self.record(key, "failed", True, reason=str(exc)[:240])

    def retry(self, key, action):
        job = self.old.get(key, {}).copy()
        status = reserve(job, self.now)
        job["status"] = status
        self.rows[key] = job
        self.errors.append(key)
        if status == "reserved":
            self.save()
            action()
            job["status"] = "requested"

    def save(self):
        queue = {**self.old, **self.rows}
        if queue == self.old:
            return
        body = {"branch": STATE, "message": "chore(ops): checkpoint delivery queue",
                "content": base64.b64encode(json.dumps({"queue": queue}, sort_keys=True,
                                                       indent=2).encode()).decode()}
        if self.blob:
            body["sha"] = self.blob
        self.blob = api("contents/" + FILE, body)["content"]["sha"]
        self.old = json.loads(json.dumps(queue))

    def ingest(self):
        code = pending(self.root)
        if not code:
            self.record("ingest", "empty")
            return
        branch = f"agent/ingest-fonte-{code[1:]}-{self.base}"
        opened = [p for p in self.prs if p["head"]["ref"].startswith("agent/ingest-")]
        if opened:
            if len(opened) != 1 or not opened[0]["head"]["ref"].startswith(f"agent/ingest-fonte-{code[1:]}-"):
                raise ValueError("competing ingest")
            self.record("ingest:" + opened[0]["head"]["ref"] + ":open", "pr_open", pr=opened[0]["number"])
            self.record("ingest", "pr_open", pr=opened[0]["number"], head=opened[0]["head"]["sha"])
            return
        history = list(pages("pulls?state=all&base=main&head=" + quote(REPO.split("/")[0] + ":" + branch)))
        if history:
            raise ValueError("closed or concurrent PR: reconcile before retry")
        key = "ingest:" + branch
        head = self.refs.get(branch)
        if not head:
            runs = api("actions/workflows/stage-ingest.yml/runs?branch=main&per_page=5")["workflow_runs"]
            if any(r["status"] != "completed" for r in runs):
                self.record("ingest", "staging")
                return
            self.retry(key + ":stage", lambda: api("actions/workflows/stage-ingest.yml/dispatches", {"ref": "main"}))
            return
        run = staged(branch, self.base, head)
        self.record(key + ":stage", "staged", head=head)

        def emit():
            with open(os.environ["GITHUB_OUTPUT"], "a") as out:
                print(f"branch={branch}\nhead={head}\nrun={run}", file=out)
        self.retry(key + ":open", emit)

    def editorial(self):
        today = NOW.astimezone(ROME)
        found = False
        for branch, sha in self.refs.items():
            match = re.fullmatch(r"automation/evidence-(ART-\d{4})", branch)
            if not match:
                continue
            key = match[1]
            data, _ = read(f"docs/automation/evidence/{key}.json", sha)
            packet = json.loads(data or b"{}")
            if packet.get("id") != key or not packet.get("references") or not packet.get("limits"):
                self.record(key, "B1_incomplete", True, head=sha)
                continue
            found |= packet.get("checked") == today.date().isoformat()
            paths = [f"content/articles/{key}.{lang}.md" for lang in ("it", "en")]
            if all((self.root / p).is_file() for p in paths):
                text = (self.root / paths[0]).read_text().split("---", 2)[1]
                draft = bool(re.search(r"(?m)^\s+status:\s*['\"]?needs_review", text))
                self.record(key, "C_release_required" if draft else "merged", draft, evidence=sha)
                continue
            head = "research/article-" + key
            matches = [p for p in self.prs if p["head"]["ref"] == head]
            tip = self.refs.get(head)
            if not tip:
                self.record(key, "B2_missing_branch", True, evidence=sha)
                continue
            missing = [p for p in paths if not read(p, tip)[0]]
            if missing:
                self.record(key, "B2_missing_files", True, missing=missing, head=tip, evidence=sha)
            elif len(matches) != 1 or matches[0]["draft"] or matches[0]["head"]["sha"] != tip:
                self.record(key, "B2_missing_PR", True, head=tip, evidence=sha)
            else:
                pr = matches[0]
                diff = list(pages(f"pulls/{pr['number']}/files"))
                if len(diff) != 2 or {f["filename"] for f in diff if f["status"] == "added"} != set(paths):
                    self.record(key, "B2_invalid_diff", True, head=tip)
                else:
                    self.record(key, "pr_open", pr=pr["number"], head=tip, evidence=sha)
        if today.weekday() in (0, 2, 4) and today.hour >= 4:
            self.record("B1:" + today.date().isoformat(), "saved" if found else "missing", not found)

    def acquisition(self):
        today = NOW.astimezone(ROME)
        if today.hour < 3:
            return
        day = today.date().isoformat()
        key = "A:" + day
        candidates = [p for p in self.prs if p["head"]["ref"].startswith("research/")]
        for pr in candidates:
            if dt.datetime.fromisoformat(pr["created_at"].replace("Z", "+00:00")).astimezone(ROME).date() != today.date():
                continue
            files = list(pages(f"pulls/{pr['number']}/files"))
            if len(files) == 2 and not pr["draft"] and all(f["status"] == "added" for f in files):
                names = sorted(f["filename"] for f in files)
                match = re.fullmatch(r"sources/incremental/(Fonte_\d{2,3})\.proposals\.json", names[0])
                if match and names[1].startswith("sources/incremental/" + match[1] + "_") and names[1].endswith(".md"):
                    self.record(key, "pr_open", pr=pr["number"], head=pr["head"]["sha"])
                    return
        since = today.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(dt.timezone.utc)
        archived = api("commits?sha=" + self.base + "&path=sources/incremental&since=" +
                       since.strftime("%Y-%m-%dT%H:%M:%SZ"))
        if archived:
            self.record(key, "archive_activity", sha=archived[0]["sha"])
            return
        ref = self.refs.get("automation/no-result-" + day)
        if ref:
            body = json.loads(read(f"docs/automation/no-result/{day}.json", ref)[0])
            if (body.get("day") == day and body.get("window") and body.get("dedup")
                    and isinstance(body.get("sources"), list) and len(body["sources"]) >= 2
                    and all(isinstance(url, str) and url.startswith("https://") for url in body["sources"])):
                self.record(key, "negative_pending_review", head=ref)
                return
        self.record(key, "missing", True)

    def review(self):
        for pr in self.prs:
            ref = pr["head"]["ref"]
            if not ref.startswith(("research/", "agent/ingest-", "agent/publish-")):
                continue
            created = dt.datetime.fromisoformat(pr["created_at"].replace("Z", "+00:00"))
            late = (NOW - created).total_seconds() > 86400
            self.record("pr:" + str(pr["number"]), "overdue" if late else "review_or_merge",
                        late, head=pr["head"]["sha"])

    def deployment(self):
        runs = api("actions/workflows/ci.yml/runs?branch=main&head_sha=" + self.base)["workflow_runs"]
        valid = [r for r in runs if r["event"] in ("push", "workflow_dispatch") and r["head_sha"] == self.base]
        if not valid:
            raise ValueError("main CI absent")
        run = max(valid, key=lambda x: x["id"])
        if run["status"] != "completed":
            self.record("deploy", "waiting", run=run["id"])
            return
        if run["conclusion"] != "success":
            jobs = api(f"actions/runs/{run['id']}/jobs")["jobs"]
            failed = {j["name"] for j in jobs if j["conclusion"] in ("failure", "timed_out")}
            if failed == {"deploy"} and run["run_attempt"] < 4 and api("commits/main")["sha"] == self.base:
                self.retry("deploy:" + self.base, lambda: api(f"actions/runs/{run['id']}/rerun-failed-jobs", {}))
                return
            raise ValueError("CI blocked or deploy retries exhausted")
        expected = artifact(run["id"], "delivery-proof-" + self.base, "proof.json")
        results = verify(expected, self.base)
        bad = any(v != "verified" for v in results.values())
        self.record("deploy", "public_mismatch" if bad else "public_verified", bad,
                    sha=self.base, paths=results, events=expected["events"])

    def execute(self):
        for key, action in [("ingest", self.ingest), ("acquisition", self.acquisition), ("editorial", self.editorial),
                            ("review", self.review), ("deploy", self.deployment)]:
            self.guard(key, action)
        for key in self.old.keys() - self.rows.keys():
            if key.startswith("pr:") and self.old[key]["status"] != "closed":
                self.record(key, "closed")
        for key in self.old.keys() - self.rows.keys():
            if key.startswith(("ingest:", "deploy:")) and self.base not in key:
                self.record(key, "superseded")
        self.save()
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
            print("## Delivery audit\n\nMain", self.base, "\n\nFailed or awaiting recovery:", len(self.errors),
                  "\n\n[Queue](https://github.com/" + REPO + "/blob/" + STATE + "/" + FILE + ")", file=out)
        if self.errors:
            raise SystemExit("Delivery incomplete: " + ", ".join(self.errors))


if __name__ == "__main__":
    if os.environ["GITHUB_REPOSITORY"] != REPO or os.environ["GITHUB_REF"] != "refs/heads/main":
        raise SystemExit("trusted main only")
    Supervisor(os.environ["GITHUB_SHA"]).execute()
