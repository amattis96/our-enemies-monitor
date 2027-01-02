"""Main-only reconciliation. GitHub artifacts and refs are the source of truth."""
import base64
import hashlib
import orders
import readiness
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

from candidate import check_files, inventory
from proof import verify
import status
from quarantine import eligible, exclusions, expired, verdict

REPO = "amattis96/our-enemies-monitor"
STATE = "automation/oem-state"
FILE = "docs/automation/queue.json"
NOW = dt.datetime.now(dt.timezone.utc)
ROME = ZoneInfo("Europe/Rome")


def api(path, raw=False, missing=False):
    args = ["gh", "api", "repos/" + REPO + "/" + path]
    env = os.environ.copy()
    if "STATUS_TOKEN" in env and path.split("?")[0].endswith("/statuses"):
        env["GH_TOKEN"] = env["STATUS_TOKEN"]
    result = subprocess.run(args, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=420)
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


def packet_status(day, sha):
    for status in pages(f"commits/{sha}/statuses"):
        if (status["context"] == "oem/acquisition/" + day
                and (status.get("creator") or {}).get("login") == "github-actions[bot]"):
            detail = status.get("description") or ""
            match = re.match(r"^(?:INVALID|RETRY) ([123])/3 ", detail)
            return (int(match[1]), detail) if match else (0, "")
    return 0, ""


def pending(root, excluded=()):
    for path in sorted((root / "sources/incremental").glob("Fonte_*.proposals.json"),
                       key=lambda p: int(p.name.split("_")[1].split(".")[0])):
        source = json.loads(path.read_bytes())["source"]
        code = source["code"]
        if not re.fullmatch(r"S\d{2,3}", code):
            raise ValueError("source code")
        if code in excluded:
            continue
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
    check_files("S" + re.fullmatch(r"agent/ingest-fonte-(\d{2,3})-[a-f0-9]{40}", branch)[1],
                files, base, head, read)
    return run


class MainMoved(Exception):
    pass


def sync_allowed(ref, files):
    event = re.fullmatch(r"agent/publish-(EXT-\d{3})", ref)
    if event:
        return (int(event[1][4:]) > 34 and len(files) == 1 and files[0]["status"] == "modified"
                and files[0]["filename"] == f"data/events/{event[1]}.json")
    src = re.fullmatch(r"agent/ingest-fonte-(\d{2,3})-[a-f0-9]{40}", ref)
    if src:
        return bool(files) and inventory("S" + src[1], files)
    if not files or any(f["status"] != "added" for f in files):
        return False
    paths = {f["filename"] for f in files}
    art = re.fullmatch(r"research/article-(ART-\d{4})", ref)
    if art:
        return paths == {f"content/articles/{art[1]}.{lang}.md" for lang in ("it", "en")}
    source = re.fullmatch(r"research/fonte-(\d{2,3})-(\d{4}-\d\d-\d\d)", ref)
    if source:
        stem = "sources/incremental/Fonte_" + source[1]
        return paths == {stem + ".proposals.json", stem + "_Aggiornamento_OSINT_" + source[2] + ".md"}
    return False


def source_pair(files):
    if len(files) != 2 or any(f["status"] != "added" for f in files):
        return False
    a, b = sorted(f["filename"] for f in files)
    match = re.fullmatch(r"sources/incremental/(Fonte_\d{2,3})\.proposals\.json", a)
    return bool(match and b.startswith("sources/incremental/" + match[1] + "_") and b.endswith(".md"))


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


def incident_delta(old, current):
    def active(rows):
        return {(k, r["status"], r.get("original", "")) for k, r in rows.items()
                if r.get("severity") == "failed" and not r.get("first_mismatch")}
    now = active(current)
    fingerprint = hashlib.sha256(json.dumps(sorted(now)).encode()).hexdigest()[:16]
    return fingerprint, len(now - active(old))


class Supervisor:
    def __init__(self, base, root=Path(".")):
        self.base, self.root = base, root
        self.errors, self.rows = [], {}
        self.now = int(NOW.timestamp())
        self.prs = [p for p in pages("pulls?state=open&base=main") if receipt(p)]
        self.refs = {x["name"]: x["commit"]["sha"] for x in pages("branches")}
        if self.refs["main"] != base:
            raise MainMoved()
        data, self.blob = read(FILE, STATE) if STATE in self.refs else (None, None)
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
        if status == "exhausted":
            self.errors.append(key)
        if status == "reserved":
            action()

    def classify(self):
        pending_states = {"pending", "backlog", "reserved", "backoff", "waiting", "staging", "behind",
                          "overdue", "pr_open", "review_or_merge", "C_release_required",
                          "ready", "partial", "negative_pending_review", "waiting_for_source", "blocked_review", "format_retry", "quarantined"}
        for name, row in self.rows.items():
            previous = self.old.get(name, {})
            waiting = row["status"] in pending_states
            prior = previous.get("original", previous.get("status"))
            continuous = prior == row["status"] or (name.startswith("B1:") and prior == "missing" and waiting)
            if name.startswith("pr:") and prior in ("review_or_merge", "overdue") and waiting:
                continuous = True
            if name == "ingest" and previous.get("pr") != row.get("pr"):
                continuous = False
            if continuous:
                row.setdefault("since", previous.get("since", self.now))
            else:
                row.setdefault("since", self.now)
            if waiting and self.now - row["since"] >= 72 * 3600:
                row["original"] = row["status"]
                row["status"] = "stuck"
                if name not in self.errors:
                    self.errors.append(name)
            row["severity"] = ("failed" if name in self.errors or row["status"] == "INVALID" else "pending" if waiting or row["status"] == "evidence_wait" else "gap" if row["status"] == "gap" else "ok")

    def save(self):
        self.classify()
        # Invalid packets stay visible until a replacement SHA or a rejected/merged receipt.
        incidents = {k for k in self.errors if not self.rows[k].get("first_mismatch")}
        incidents.update(k for k, r in self.rows.items() if r["status"] in ("INVALID", "backlog", "quarantined"))
        fingerprint, alerts = incident_delta(self.old, self.rows)
        self.plan("alerts", alerts)
        self.plan("fingerprint", fingerprint)
        self.plan("incidents", len(incidents))
        queue = {**self.old, **self.rows}
        self.plan("pending", sum(r["severity"] == "pending" for r in self.rows.values()))
        self.plan("overdue", sum(r["status"] == "overdue" for r in self.rows.values()))
        if queue != self.old:
            report = status.snapshot(self.root, self.rows, self.now, getattr(self, "releases", None))
            Path(os.environ["RUNNER_TEMP"], "queue.json").write_text(
                json.dumps({"queue": queue, "status": report}, sort_keys=True, indent=2))
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print("changed=" + ("yes" if queue != self.old else "no"), file=out)
            print("blob=" + (self.blob or ""), file=out)
            print("create=" + ("yes" if STATE not in self.refs else "no"), file=out)
            print("failures=" + str(len(self.errors)), file=out)

    def plan(self, key, value):
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print(f"{key}={value}", file=out)

    def inspect_queue(self):
        self.closed = [p for p in pages("pulls?state=closed&base=main") if receipt(p)]
        def comments(n):
            return list(pages(f"issues/{n}/comments"))
        self.excluded = exclusions(self.root, self.closed, comments)
        for code, n in self.excluded.items():
            self.record("quarantine:" + code, "quarantined", pr=n)
        for key in self.old:
            if key.startswith("quarantine:") and key not in self.rows:
                self.record(key, "resolved")
        self.blocked = {}
        for pr in self.prs:
            if not eligible(pr):
                continue
            n = pr["number"]
            v = verdict(pr, comments(n))
            if v:
                self.blocked[n] = v
                if expired(v, self.now) and not getattr(self, "retiring", False):
                    self.plan("retire_pr", n)
                    self.plan("retire_head", v["head"])
                    self.retiring = True

    def read_releases(self):
        """Open release and correction PRs, for the report and the review clock. A failed read never stops the scan."""
        def found(pr):
            if readiness.PR.fullmatch(pr["head"]["ref"]):
                return readiness.release(pr, list(pages(f"issues/{pr['number']}/comments")), read)
        try:
            self.releases = [row for row in map(found, self.prs) if row]
        except Exception as exc:
            print("Release PRs unavailable", type(exc).__name__)
            self.releases = None

    def check_base(self, pr):
        if pr["number"] in getattr(self, "blocked", {}):
            return "blocked"
        n, head = pr["number"], pr["head"]
        ref, tip = head["ref"], head["sha"]
        if pr.get("draft") or self.refs.get(ref) != tip:
            raise ValueError(f"draft or changed ref #{n}")
        if not re.fullmatch(r"[a-f0-9]{40}", tip):
            raise ValueError("invalid head")
        diff = api(f"compare/{self.base}...{tip}?per_page=1")
        if diff["behind_by"] == 0 and diff["ahead_by"] > 0:
            return
        if not diff["behind_by"] or diff["ahead_by"] < 1:
            raise ValueError(f"empty PR #{n}")
        key = f"sync:{n}:{self.base}:{tip}"
        self.record(key, "behind", False, pr=n, head=tip, behind=diff["behind_by"])
        if n != 64 and not any(l["name"] == "automerge:hold" for l in pr["labels"]):
            files = list(pages(f"pulls/{n}/files"))
            if not sync_allowed(ref, files):
                raise ValueError(f"unsafe sync #{n}")
            if ref.startswith("agent/publish-EXT-"):
                path = files[0]["filename"]
                original = read(path, diff["merge_base_commit"]["sha"])[1]
                if not original or original != read(path, self.base)[1]:
                    raise ValueError(f"event changed on main #{n}")
                # Auto-merge alone refreshes reviewed events after a valid handoff.
                return "behind"
            for path in (f["filename"] for f in files if f["status"] == "modified"):
                # An ingest may append to an existing record. Refresh only while main still has that record.
                original = read(path, diff["merge_base_commit"]["sha"])[1]
                if not original or original != read(path, self.base)[1]:
                    raise ValueError(f"record changed on main #{n}")
            if getattr(self, "updating", False):
                # One refresh per scan. The checks above never wait for it, or their alarm would come and go.
                return "behind"
            state = self.old.get(key, {}).copy()
            status = reserve(state, self.now)
            self.rows[key].update(state)
            self.rows[key]["status"] = status
            if status == "reserved":
                self.updating = True
                self.plan("sync_pr", n)
                self.plan("sync_head", tip)
            if status == "exhausted":
                self.errors.append(key)
        return "behind"

    def ingest(self):
        code = pending(self.root, getattr(self, "excluded", {}))
        self.record("ingest", "pending", base=self.base)
        if not code:
            self.record("ingest", "empty")
            return
        branch = f"agent/ingest-fonte-{code[1:]}-{self.base}"
        opened = [p for p in self.prs if p["head"]["ref"].startswith("agent/ingest-fonte-")]
        if opened:
            if len(opened) != 1 or not opened[0]["head"]["ref"].startswith(f"agent/ingest-fonte-{code[1:]}-"):
                raise ValueError("competing ingest")
            state = self.check_base(opened[0])
            if state == "blocked":
                self.record("ingest", "blocked_review", pr=opened[0]["number"])
                return
            if state == "behind":
                self.record("ingest", "behind", pr=opened[0]["number"])
                return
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
            self.retry(key + ":stage", lambda: self.plan("stage", "yes"))
            return
        run = staged(branch, self.base, head)
        self.record(key + ":stage", "staged", head=head)

        def emit():
            with open(os.environ["GITHUB_OUTPUT"], "a") as out:
                print(f"branch={branch}\nhead={head}\nrun={run}", file=out)
        self.retry(key + ":open", emit)

    def editorial(self):
        today = NOW.astimezone(ROME)
        slots = set()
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
            slots.add(packet.get("slot", packet.get("checked")))
            paths = [f"content/articles/{key}.{lang}.md" for lang in ("it", "en")]
            if all((self.root / p).is_file() for p in paths):
                text = (self.root / paths[0]).read_text().split("---", 2)[1]
                draft = bool(re.search(r"(?m)^\s+status:\s*['\"]?needs_review", text))
                self.record(key, "C_release_required" if draft else "merged", False, evidence=sha)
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
        for key in self.old:
            if re.fullmatch(r"B1:\d{4}-\d\d-\d\d", key) and self.old[key]["status"] != "saved":
                self.record(key, "saved" if key[3:] in slots else "backlog")
        for offset in range(7):
            day = today.date() - dt.timedelta(days=offset)
            if day.weekday() not in (0, 2, 4) or (offset == 0 and today.hour < 4):
                continue
            key = "B1:" + day.isoformat()
            if offset and key not in self.old and day < dt.date(2026, 12, 21):
                continue
            found = day.isoformat() in slots
            self.record(key, "saved" if found else ("backlog" if offset else "missing"), not found and not offset)

    def acquisition(self):
        today = NOW.astimezone(ROME)
        day = today.date().isoformat()
        worker = self.refs.get("automation/steps-A")
        carry = orders.carry_day(read("docs/automation/work/A.in.json", worker)[0], day) if worker else None
        key = "A:" + day
        by_day = {}
        for p in [*self.prs, *getattr(self, "closed", [])]:
            match = re.fullmatch(r"research/fonte-\d{2,3}-(\d{4}-\d\d-\d\d)", p["head"]["ref"])
            if match:
                by_day.setdefault(match[1], p)
        for branch, sha in self.refs.items():
            match = re.fullmatch(r"automation/acquisition-(\d{4}-\d\d-\d\d)", branch)
            if not match:
                continue
            slot = match[1]
            if slot > day:
                continue
            row = "A:" + slot
            if slot in by_day:
                pr = by_day[slot]
                if pr["state"] == "closed":
                    self.record(row, "merged" if pr.get("merged_at") else "rejected", pr=pr["number"], head=pr["head"]["sha"])
                elif pr["number"] in getattr(self, "blocked", {}):
                    self.record(row, "blocked_review", pr=pr["number"], **self.blocked[pr["number"]])
                elif not pr["draft"] and source_pair(list(pages(f"pulls/{pr['number']}/files"))):
                    self.record(row, "pr_open", pr=pr["number"], head=pr["head"]["sha"])
                else:
                    self.record(row, "invalid_PR", True, pr=pr["number"])
                continue
            if slot < day and slot != carry and self.old.get(row, {}).get("packet") == sha and self.old[row]["status"] in ("gap", "negative_pending_review", "INVALID"):
                self.rows[row] = self.old[row].copy()
                continue
            if sha == self.base or not api(f"compare/{self.base}...{sha}?per_page=1")["ahead_by"]:
                self.record(row, "INVALID", packet=sha, reason="branch without independent packet commit")
                continue
            count, detail = packet_status(slot, sha)
            if count:
                self.record(row, "INVALID" if count == 3 else "format_retry", packet=sha, reason=detail)
                continue
            if slot >= orders.START:
                raw = read(orders.path(slot), sha)[0]
                try:
                    order = orders.decode(raw, slot)
                    state = orders.phase(order, day)
                    if state == "gap" and slot == carry:
                        state = "partial"
                except (ValueError, TypeError, KeyError, AttributeError):
                    self.record(row, "invalid_order", True, packet=sha)
                    continue
                if state != "complete":
                    self.record(row, state, packet=sha, progress=order["state"])
                    continue
            # A PR blocked on evidence keeps its number, the writer takes the next one.
            blocker = next((p for p in self.prs if p["number"] not in getattr(self, "blocked", {}) and re.fullmatch(r"research/fonte-\d{2,3}-\d{4}-\d\d-\d\d", p["head"]["ref"])), None)
            if blocker:
                self.record(row, "waiting_for_source", pr=blocker["number"], packet=sha)
            elif slot < day:
                self.record(row, "awaiting_PR", True, packet=sha)
            else:
                self.record(row, "pending", packet=sha)
        if day >= orders.START:
            first = dt.date.fromisoformat(orders.START)
            for i in range((today.date() - first).days):
                previous = "A:" + (first + dt.timedelta(days=i)).isoformat()
                if previous not in self.rows and previous[2:] not in by_day:
                    self.record(previous, "gap", progress="absent")
            if key not in self.rows:
                if day in by_day:
                    pr = by_day[day]
                    self.record(key, "rejected" if pr["state"] == "closed" and not pr.get("merged_at") else "missing_order",
                                pr=pr["number"])
                else:
                    self.record(key, "missing_order" if today.hour >= 3 else "pending", today.hour >= 3)
            return
        if key in self.rows or today.hour < 3:
            return
        if day in by_day and by_day[day]["state"] == "closed" and not by_day[day].get("merged_at"):
            self.record(key, "rejected", pr=by_day[day]["number"])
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
            manifest = re.fullmatch(r"agent/runs-[ABCEF]-[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])", ref)
            if manifest and (pr.get("draft") or any(l["name"] == "automerge:hold" for l in pr.get("labels", []))):
                continue
            if not manifest and not ref.startswith(("research/", "agent/ingest-", "agent/publish-")):
                continue
            created = dt.datetime.fromisoformat(pr["created_at"].replace("Z", "+00:00"))
            v = getattr(self, "blocked", {}).get(pr["number"])
            if v:
                self.record("pr:" + str(pr["number"]), "blocked_review", **v)
                continue
            n, key = pr["number"], "pr:" + str(pr["number"])
            if not pr.get("draft") and re.fullmatch(r"agent/publish-EXT-\d{3}|research/(article-ART-\d{4}|fonte-\d{2,3}-\d{4}-\d\d-\d\d)", ref):
                self.guard("base:" + str(n), lambda: self.check_base(pr))
            since = int(created.timestamp())
            wait = None if pr.get("draft") else self.evidence_wait(pr)
            if wait and wait["active"]:
                # Nobody is late: the block holds until new evidence or the date of the next examination.
                for sync in [k for k in self.rows if k.startswith(f"sync:{n}:")]:
                    del self.rows[sync]
                self.record(key, "evidence_wait", head=pr["head"]["sha"], since=wait["since"],
                            recheck_from=dt.datetime.fromtimestamp(wait["due"], dt.timezone.utc).date().isoformat())
                continue
            if wait and wait["due"]:
                since = max(since, wait["due"])
            elif wait and wait["lapsed"]:
                # The time spent waiting for evidence is not a delay: count from the scan that saw the block end.
                old = self.old.get(key, {})
                since = self.now if old.get("status") == "evidence_wait" else max(since, old.get("since", 0))
            self.record(key, "overdue" if self.now - since >= 72 * 3600 else "review_or_merge",
                        False, head=pr["head"]["sha"], since=since)

    def evidence_wait(self, pr):
        """The evidence block of a release PR, or None when the ordinary clock applies.

        None also when the releases could not be read, a required check is missing or failed, or anything raises.
        """
        row = next((r for r in getattr(self, "releases", None) or []
                    if r["pr"] == pr["number"] and r["kind"] == "publish"), None)
        if not row or self.rows.get("base:" + str(pr["number"])):
            return None
        try:
            wait = readiness.evidence_wait(self.root, row, self.now)
            if wait["due"] is None:
                return wait
            runs = api(f"commits/{pr['head']['sha']}/check-runs?per_page=100")["check_runs"]
            for name in ("check", "evidence-diff"):
                last = max((c for c in runs if c["name"] == name and c["app"]["slug"] == "github-actions"),
                           key=lambda c: c["id"])
                if last["status"] == "completed" and last["conclusion"] != "success":
                    return None
            return wait
        except Exception as exc:
            print("Evidence wait unavailable", pr["number"], type(exc).__name__)
            return None

    def deployment(self):
        runs = api("actions/workflows/ci.yml/runs?branch=main&head_sha=" + self.base)["workflow_runs"]
        valid = [r for r in runs if r["event"] in ("push", "workflow_dispatch") and r["head_sha"] == self.base]
        if not valid:
            self.retry("deploy:" + self.base, lambda: self.plan("rebuild", "yes"))
            return
        run = max(valid, key=lambda x: x["id"])
        if run["status"] != "completed":
            self.record("deploy", "waiting", run=run["id"])
            return
        if run["conclusion"] != "success":
            jobs = api(f"actions/runs/{run['id']}/jobs")["jobs"]
            failed = {j["name"] for j in jobs if j["conclusion"] in ("failure", "timed_out")}
            if failed == {"deploy"} and run["run_attempt"] < 4 and api("commits/main")["sha"] == self.base:
                self.retry("deploy:" + self.base, lambda: self.plan("rerun", run["id"]))
                return
            raise ValueError("CI blocked or deploy retries exhausted")
        try:
            expected = artifact(run["id"], "delivery-proof-" + self.base, "proof.json")
        except ValueError as exc:
            if "missing or ambiguous receipt" not in str(exc):
                raise
            self.retry("proof:" + self.base, lambda: self.plan("rebuild", "yes"))
            return
        self.record("proof:" + self.base, "available")
        self.record("deploy:" + self.base, "deployed", run=run["id"])
        results = verify(expected, self.base)
        for key, row in self.rows.items():
            if re.fullmatch(r"ART-\d{4}", key) and row["status"] == "merged":
                for prefix in ("", "en/"):
                    results.setdefault(prefix + "articles/" + key + "/", "missing_from_build")
        bad = any(v != "verified" for v in results.values())
        old = self.old.get("deploy", {})
        transient = bad and all(x != "missing_from_build" for x in results.values())
        first = transient and not (old.get("sha") == self.base and old.get("status") == "public_mismatch")
        self.record("deploy", "public_mismatch" if bad else "public_verified", bad,
                    sha=self.base, first_mismatch=first, paths=results, events=expected["events"])

    def execute(self):
        self.inspect_queue()
        self.read_releases()
        for key, action in [("ingest", self.ingest), ("acquisition", self.acquisition), ("editorial", self.editorial),
                            ("review", self.review), ("deploy", self.deployment)]:
            self.guard(key, action)
        for key in self.old.keys() - self.rows.keys():
            if key.startswith("pr:") and self.old[key]["status"] != "closed":
                self.record(key, "closed")
        for key in self.old.keys() - self.rows.keys():
            if key.startswith(("sync:", "base:")) or (key.startswith(("ingest:", "deploy:", "proof:")) and self.base not in key):
                self.record(key, "superseded")
        if api("commits/main")["sha"] != self.base:
            raise MainMoved()
        self.save()
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
            for key in self.errors:
                print("-", key, self.rows[key]["status"], file=out)
            print("## Delivery audit\n\nMain", self.base, "\n\nFailed or awaiting recovery:", len(self.errors),
                  "\n\n[Queue](https://github.com/" + REPO + "/blob/" + STATE + "/" + FILE + ")\n", file=out)
            print(status.markdown(status.snapshot(self.root, self.rows, self.now, getattr(self, "releases", None))), file=out)



if __name__ == "__main__":
    if os.environ["GITHUB_REPOSITORY"] != REPO or os.environ["GITHUB_REF"] != "refs/heads/main":
        raise SystemExit("trusted main only")
    try:
        Supervisor(os.environ["GITHUB_SHA"]).execute()
    except MainMoved:
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print("deferred=yes", file=out)
        print("Main advanced. Next scan will use the new revision.")
