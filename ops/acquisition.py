"""Materialize one reviewed-by-research packet as a source PR. No merges."""
import datetime as dt
import json
import os
import re
import subprocess
from urllib.parse import urlsplit

from supervisor import REPO, ROME, Supervisor, api, pages, read

PREFIX = "automation/acquisition-"
ROOT = "sources/incremental/"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def field(obj, key):
    value = obj[key]
    require(isinstance(value, str) and 0 < len(value.strip()) <= 2500
            and not any(ord(c) < 32 for c in value) and "<" not in value, "invalid " + key)
    return value.strip()


def iso(value):
    require(dt.date.fromisoformat(value).isoformat() == value, "invalid date")
    return value


def render(p, day):
    d = p["delivery"]
    require(d["version"] == 1 and p["day"] == iso(day), "packet day/version")
    require(re.fullmatch("[a-f0-9]{40}", p["base"]), "base")
    require(re.fullmatch(r"S[0-9]{2,3}", d["baseline"]), "baseline")
    num = int(d["baseline"][1:]) + 1
    require(10 <= num <= 999, "source range")
    stem = ROOT + f"Fonte_{num}"
    path = stem + "_Aggiornamento_OSINT_" + day + ".md"
    title = f"Fonte_{num} | Aggiornamento OSINT mirato | {day}"
    start, end = iso(p["window"]["start"]), iso(p["cutoff"])
    require((dt.date.fromisoformat(end) - dt.date.fromisoformat(start)).days >= 3, "missing overlap")
    require(start <= end <= day and iso(d["date"]) <= day, "coverage")
    require(d["level"] in ("E1", "E2") and d["type"] in ("NEW_POLICY", "NEW_EVENT"), "scope")
    require(isinstance(d["themes"], list) and d["themes"] and
            all(re.fullmatch("[a-z_]+", t) for t in d["themes"]), "themes")
    require(isinstance(d["related"], list) and
            all(re.fullmatch(r"(EXT-\d{3}|TL-\d{4})", x) for x in d["related"]), "related")
    refs, lines, hosts = [], [], set()
    for i, r in enumerate(d["references"], 1):
        key = f"R{i:02}"
        url = field(r, "url")
        parts = urlsplit(url)
        require(parts.scheme == "https" and parts.hostname and not parts.username
                and not parts.password and not re.search(r"[\s>]", url), "unsafe reference")
        hosts.add(parts.hostname)
        require(iso(r["date"]) <= day, "future reference")
        refs.append(dict(key=key, title={"it": field(r, "title")}, publisher=field(r, "publisher"),
                         url=url, published=r["date"]))
        lines.append(f"- {key} | {r['publisher']} | {r['date']} | {r['title']} | "
                     f"{field(r, 'locator')} | <{url}>")
    require(len({r["url"] for r in refs}) == len(refs), "duplicate reference")
    require(2 <= len(refs) <= 8 and len(hosts) >= 2, "missing cross-check")
    item = "OEM-" + day.replace("-", "") + "-001"
    op = dict(op="create_event", ref=item, item=item, sources=[r["key"] for r in refs],
              notes=["Candidate only. Targeted coverage. No cutoff advancement."],
              update_type=d["type"], evidence_level=d["level"], title={"it": field(d, "title")},
              description={"it": field(d, "fact")}, date=dict(start=d["date"], end=None, precision="day"),
              published=refs[0]["published"], themes=d["themes"], geography={"it": field(d, "geography")},
              places=[], evidence_note={"it": field(d, "basis")}, publisher=refs[0]["publisher"],
              url=refs[0]["url"], claims=dict(perpetrator=None, sponsor=None, motive=None, impact=None),
              contrary_evidence={"it": field(d, "limits")}, related=d["related"])
    source = dict(code=f"S{num}", file=path, title={"it": title}, created_at=day,
                  coverage=dict(start=start, end=end), baseline_source=d["baseline"], repository_commit=p["base"])
    pair = dict(schema_version="1.1", source=source, references=refs, operations=[op])
    report = (f"# {title}\n\nRicerca mirata dal {start} al {day}. Copertura non esaustiva. "
              f"Cutoff invariato al {end} ({d['baseline']}).\n\n"
              f"## {item} | {d['title']}\n\n{d['fact']}\n\n### Evidenze e limiti\n\n"
              f"{d['basis']}\n\n{d['limits']}\n\n### Confronto con l’archivio\n\n"
              f"{field(d, 'dedup')}\n\nStato candidato, needs_review.\n\n## Riferimenti\n\n"
              + "\n".join(lines) + "\n")
    return {path: report, stem + ".proposals.json": json.dumps(pair, indent=2, ensure_ascii=False) + "\n"}


def post(path, **body):
    result = subprocess.run(["gh", "api", "-X", "POST", "repos/" + REPO + "/" + path, "--input", "-"],
                            input=json.dumps(body), text=True, capture_output=True, timeout=60)
    if result.returncode:
        raise RuntimeError(f"POST {path}: {result.stderr[:180]}")
    return json.loads(result.stdout)


def ref(branch):
    obj = api("git/ref/heads/" + branch, missing=True)
    return obj["object"]["sha"] if obj else None


def history(branch):
    return [p for p in pages("pulls?state=all&head=" + REPO.split("/")[0] + ":" + branch)
            if p["head"]["ref"] == branch and (p["head"]["repo"] or {}).get("full_name") == REPO]


def verify_pair(sha, files):
    for path, text in files.items():
        require(read(path, sha)[0] == text.encode(), "different file " + path)


def receipt(prs, files):
    require(len(prs) == 1, "missing or ambiguous receipt")
    p = api("pulls/" + str(prs[0]["number"]))
    require(p["base"]["ref"] == "main" and p["head"]["repo"]["full_name"] == REPO
            and p["head"]["ref"] == prs[0]["head"]["ref"] and not p["draft"]
            and (p["state"] == "open" or p["merged_at"]), "closed or invalid PR")
    changed = list(pages(f"pulls/{p['number']}/files"))
    require(len(changed) == 2 and {f["filename"] for f in changed if f["status"] == "added"} == set(files),
            "unexpected PR diff")
    tip = p["head"]["sha"]
    verify_pair(tip, files)
    require(api("pulls/" + str(p["number"]))["head"]["sha"] == tip, "PR moved")
    print("PR_VERIFIED", p["html_url"], tip)
    return p["html_url"]


def deliver(day, packet_sha, main):
    data = read("docs/automation/acquisition/" + day + ".json", packet_sha)[0]
    require(data and len(data) < 100000, "missing or oversized checkpoint")
    p = json.loads(data)
    files = render(p, day)
    number = int(p["delivery"]["baseline"][1:]) + 1
    branch = f"research/fonte-{number}-{day}"
    require(ref(PREFIX + day) == packet_sha, "packet moved")
    prior = history(branch)
    if prior:
        return receipt(prior, files)
    require(api("compare/" + p["base"] + "..." + main + "?per_page=1")["behind_by"] == 0,
            "packet base outside main")
    baseline = read(ROOT + f"Fonte_{number-1}.proposals.json", main)[0]
    require(json.loads(baseline)["source"]["coverage"]["end"] == p["cutoff"], "cutoff mismatch")
    names = api("contents/sources/incremental?ref=" + main)
    ids = [int(m[1]) for x in names if (m := re.match(r"Fonte_(\d+)[_.]", x["name"]))]
    require(len(names) < 1000 and max(ids) == number-1, "source ID collision or outdated baseline")
    for old in pages("pulls?state=closed&base=main"):
        require(not old["head"]["ref"].startswith(f"research/fonte-{number}-"),
                "prior closed source PR")
    require(all(x["ref"] == "refs/heads/" + branch for x in
                api("git/matching-refs/heads/research/fonte-" + str(number) + "-")), "competing branch")
    for pr in pages("pulls?state=open&base=main"):
        if pr["head"]["ref"].startswith("research/"):
            require(not any(f["filename"].startswith(ROOT + "Fonte_" + str(number) + sep)
                            for f in pages(f"pulls/{pr['number']}/files") for sep in ("_", ".")),
                    "competing research PR")
    tip = ref(branch)
    if not tip:
        root = api("git/commits/" + main)["tree"]["sha"]
        tree = post("git/trees", base_tree=root, tree=[
            dict(path=path, mode="100644", type="blob", content=text) for path, text in files.items()])
        commit = post("git/commits", message=f"feat(sources): archive S{number} from {packet_sha}",
                      tree=tree["sha"], parents=[main])
        require(ref("main") == main and ref(PREFIX + day) == packet_sha, "state moved")
        try:
            post("git/refs", ref="refs/heads/" + branch, sha=commit["sha"])
        except (RuntimeError, subprocess.TimeoutExpired):
            if not ref(branch):
                raise
        tip = ref(branch)
    require(tip, "missing branch")
    verify_pair(tip, files)
    diff = api(f"compare/{main}...{tip}")
    require(len(diff["files"]) == 2 and
            {f["filename"] for f in diff["files"] if f["status"] == "added"} == set(files), "branch diff")
    require(ref("main") == main and ref(branch) == tip and ref(PREFIX + day) == packet_sha, "state moved")
    if not history(branch):
        try:
            post("pulls", base="main", head=branch, draft=False, title=f"feat(sources): Fonte_{number} | {day}",
                 body=f"Task A checkpoint {packet_sha}. Candidate only. Task C must verify original sources, "
                      "counterevidence, deduplication and both checks before handoff.")
        except (RuntimeError, subprocess.TimeoutExpired):
            if not history(branch):
                raise
    return receipt(history(branch), files)


def run():
    require(os.environ["GITHUB_REPOSITORY"] == REPO and os.environ["GITHUB_REF"] == "refs/heads/main",
            "trusted main only")
    require(os.environ.get("GH_TOKEN"), "missing AUTOMERGE_TOKEN")
    now = dt.datetime.now(ROME)
    main = os.environ["GITHUB_SHA"]
    require(ref("main") == main, "main moved, retry with current revision")
    pending = []
    for entry in api("git/matching-refs/heads/" + PREFIX):
        day = entry["ref"].removeprefix("refs/heads/" + PREFIX)
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", day) and 0 <= (now.date() - dt.date.fromisoformat(day)).days < 7:
            pending.append((day, entry["object"]["sha"]))
    errors = []
    for day, sha in sorted(pending):
        try:
            url = deliver(day, sha, main)
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
                print(f"- {day} [PR verified]({url}) from {sha}", file=out)
        except Exception as exc:
            print("FAILED", day, sha, str(exc)[:240])
            errors.append(day)
    if errors:
        raise RuntimeError("unresolved acquisition days " + ", ".join(errors))
    if now.hour >= 3 and not any(day == now.date().isoformat() for day, _ in pending):
        audit = Supervisor(main)
        audit.acquisition()
        require(not audit.errors and audit.rows, "no current acquisition packet, source PR or negative receipt")
        print("Existing acquisition receipt", sorted(audit.rows))
    elif not pending:
        print("No checkpoint yet, before the 03:00 Rome deadline.")


if __name__ == "__main__":
    run()
