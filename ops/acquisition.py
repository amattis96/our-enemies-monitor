"""Materialize one reviewed-by-research packet as a source PR. No merges."""
import datetime as dt
import orders
import json
import os
import re
import subprocess
from urllib.parse import urlsplit

from quarantine import verdict
from status import current_source
from supervisor import REPO, ROME, api, pages, read, packet_status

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


def require_overlap(previous_end, start, reason="missing overlap"):
    """Three days before the end of the previous search, not before the exhaustive cutoff."""
    days = (dt.date.fromisoformat(iso(previous_end)) - dt.date.fromisoformat(iso(start))).days
    require(days >= 3, reason)


def single(p, day):
    d = p["delivery"]
    require(d["version"] == 1 and p["day"] == iso(day), "packet day/version")
    require(re.fullmatch("[a-f0-9]{40}", p["base"]), "base")
    require(re.fullmatch(r"S[0-9]{2,3}", d["baseline"]), "baseline")
    # The number skips those held by blocked PRs, the baseline is always an archived source.
    num = p.get("number", int(d["baseline"][1:]) + 1)
    require(max(10, int(d["baseline"][1:]) + 1) <= num <= 999, "source range")
    stem = ROOT + f"Fonte_{num}"
    path = stem + "_Aggiornamento_OSINT_" + day + ".md"
    title = f"Fonte_{num} | Aggiornamento OSINT mirato | {day}"
    start, end = iso(p["window"]["start"]), iso(p["cutoff"])
    # Callers derive previous_end from the archived baseline. Only packets that
    # predate targeted searches lack it: there the two dates coincide.
    require_overlap(p.get("previous_end", end), start)
    until = iso(p["window"].get("end", day))
    require(end <= until <= day and start <= iso(d["date"]) <= until, "coverage")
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
                  coverage=dict(start=start, end=until), exhaustive_cutoff=end, baseline_source=d["baseline"], repository_commit=p["base"])
    pair = dict(schema_version="1.1", source=source, references=refs, operations=[op])
    report = (f"# {title}\n\nRicerca mirata dal {start} al {until}. Copertura non esaustiva. "
              f"Cutoff invariato al {end} ({d['baseline']}).\n\n"
              f"## {item} | {d['title']}\n\n{d['fact']}\n\n### Evidenze e limiti\n\n"
              f"{d['basis']}\n\n{d['limits']}\n\n### Confronto con l’archivio\n\n"
              f"{field(d, 'dedup')}\n\nStato candidato, needs_review.\n\n## Riferimenti\n\n"
              + "\n".join(lines) + "\n")
    return path, stem + ".proposals.json", pair, report


def render(p, day):
    d = p["delivery"]
    items = d.get("operations", [d])
    require(isinstance(items, list) and 1 <= len(items) <= 8, "operations")
    refs, ops, sections = {}, [], []
    for i, item in enumerate(items, 1):
        spec = dict(item, baseline=d["baseline"], version=d["version"])
        path, side, pair, report = single(dict(p, delivery=spec), day)
        op = pair["operations"][0]
        op["ref"] = op["item"] = op["item"][:-3] + f"{i:03}"
        keys = []
        for r in pair["references"]:
            key = r["url"]
            if key not in refs:
                refs[key] = dict(r, key=f"R{len(refs)+1:02}")
            keys.append(refs[key]["key"])
        op["sources"] = keys
        require(not any(o["description"] == op["description"] for o in ops), "duplicate operation")
        ops.append(op)
        section = report.split("\n## ", 1)[1].split("\n## Riferimenti")[0]
        sections.append("## " + op["item"] + section[len(op["item"]):] +
                        "\nFonti: " + ", ".join(k + " " + field(r, "locator") for k, r in zip(keys, spec["references"])) + ".\n")
    if len(ops) > 1:
        report = report.split("\n## ", 1)[0] + "\n" + "\n".join(sections) + "\n## Riferimenti\n\n"
        report += "".join(f"- {r['key']} | {r['publisher']} | {r['published']} | {r['title']['it']} | <{url}>\n"
                          for url, r in refs.items())
    pair.update(operations=ops, references=list(refs.values()))
    return {path: report, side: json.dumps(pair, indent=2, ensure_ascii=False) + "\n"}


def post(path, **body):
    result = subprocess.run(["gh", "api", "-X", "POST", "repos/" + REPO + "/" + path, "--input", "-"],
                            input=json.dumps(body), text=True, capture_output=True, timeout=420)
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
    # C may correct the two additions. Verify identity and shape, never overwrite edits.
    side = next(k for k in files if k.endswith(".json"))
    md = next(k for k in files if k.endswith(".md"))
    value = json.loads(read(side, tip)[0])
    source = value["source"]
    require(source["file"] == md and source["code"] == json.loads(files[side])["source"]["code"]
            and value["operations"] and read(md, tip)[0].strip(), "invalid source receipt")
    require(api("pulls/" + str(p["number"]))["head"]["sha"] == tip, "PR moved")
    print("PR_VERIFIED", p["html_url"], tip)
    return p["html_url"]


class InvalidPacket(ValueError):
    pass


def baseline_dates(source, n):
    previous = iso(source["coverage"]["end"])
    # The pre-migration targeted S26 sidecar inherited S25's exhaustive cutoff.
    cutoff = source.get("exhaustive_cutoff")
    if cutoff is None:
        require(n <= 26, "missing structured cutoff on archive")
        cutoff = "2026-12-03" if n == 26 else previous
    require(iso(cutoff) <= previous, "invalid archive cutoff")
    return previous, cutoff


def archive_baseline(sha):
    """Latest number archived at a commit, with the search end and exhaustive cutoff of the current source."""
    names = api("contents/sources/incremental?ref=" + sha)
    ids = [int(m[1]) for x in names if (m := re.match(r"Fonte_(\d+)[_.]", x["name"]))]
    require(len(names) < 1000 and ids, "missing or truncated archive")
    number = max(ids)
    current, source = current_source((n, json.loads(read(ROOT + f"Fonte_{n}.proposals.json", sha)[0])["source"])
                                     for n in sorted(set(ids), reverse=True))
    return (number, *baseline_dates(source, current))


def free_number(prs, latest):
    """First number after the archive that no open PR holds, and the PR to wait for, if any.

    A PR blocked by Task C on its current HEAD keeps its number and stays open for
    correction or retirement, but no longer stops the following packets.
    """
    held = {}
    for x in prs:
        if x["state"] == "open" and x["head"]["ref"].startswith("research/"):
            for f in pages(f"pulls/{x['number']}/files"):
                match = re.match(ROOT + r"Fonte_(\d+)[_.]", f["filename"])
                if match:
                    held.setdefault(int(match[1]), x)
    number = latest + 1
    while number in held:
        x = held[number]
        if not verdict(x, list(pages(f"issues/{x['number']}/comments"))):
            return number, x
        number += 1
    return number, None


def failure_status(count, error):
    attempt = min(3, count + 1)
    label = "INVALID" if attempt == 3 else "RETRY"
    return f"{label} {attempt}/3 {error}"[:135].replace("\n", " ")


def deliver(day, packet_sha, main):
    modern = day >= orders.START
    data = read(orders.path(day) if modern else "docs/automation/acquisition/" + day + ".json", packet_sha)[0]
    require(ref(PREFIX + day) == packet_sha, "packet moved")
    prs = [x for x in pages("pulls?state=all&base=main") if
           (x["head"]["repo"] or {}).get("full_name") == REPO]
    for x in prs:
        match = re.fullmatch(r"research/fonte-(\d{2,3})-" + day, x["head"]["ref"])
        if match:
            # A rejected day is terminal. A different day can reuse its number.
            if x["state"] == "closed" and not x.get("merged_at"):
                return "REJECTED #" + str(x["number"])
            n = int(match[1])
            stem = ROOT + f"Fonte_{n}"
            return receipt([x], {stem + "_Aggiornamento_OSINT_" + day + ".md": "",
                                 stem + ".proposals.json": json.dumps({"source": {"code": f"S{n}"}})})
    try:
        require(data and len(data) < 100000, "missing or oversized checkpoint")
        p = orders.decode(data, day) if modern else json.loads(data)
        if modern and p["state"] != "complete":
            return "PENDING " + p["state"]
        require(re.fullmatch("[a-f0-9]{40}", p["base"]), "base")
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise InvalidPacket("invalid JSON, size or base") from exc
    require(api("compare/" + p["base"] + "..." + main + "?per_page=1")["behind_by"] == 0,
            "packet base outside main")
    latest, p["previous_end"], p["cutoff"] = archive_baseline(main)
    number, holder = (None, None) if p.get("negative") else free_number(prs, latest)
    try:
        if modern and p.get("negative"):
            require_overlap(p["previous_end"], p["window"]["start"], "missing negative overlap")
            return "NEGATIVE_DOCUMENTED pending review"
        p["number"], p["delivery"]["baseline"] = number, f"S{latest}"
        files = render(p, day)
    except (ValueError, TypeError, KeyError, AttributeError, IndexError) as exc:
        reason = str(exc) if isinstance(exc, (ValueError, KeyError)) else "invalid field type"
        raise InvalidPacket(reason) from exc
    for operation in json.loads(next(v for k, v in files.items() if k.endswith(".json")))["operations"]:
        for related in operation["related"]:
            if read(f"data/events/{related}.json", main)[0] is None:
                raise InvalidPacket("unknown related event " + related)
    if holder:
        return "WAIT #" + str(holder["number"])
    branch = f"research/fonte-{number}-{day}"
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
    if ref("main") != main:
        print("Deferred: main advanced")
        return
    pending = []
    settled = {p["head"]["ref"][-10:] for p in pages("pulls?state=closed&base=main")
               if (p["head"]["repo"] or {}).get("full_name") == REPO and
               re.fullmatch(r"research/fonte-\d{2,3}-\d{4}-\d\d-\d\d", p["head"]["ref"])}
    for entry in api("git/matching-refs/heads/" + PREFIX):
        day = entry["ref"].removeprefix("refs/heads/" + PREFIX)
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", day) and day <= now.date().isoformat():
            if (now.date() - dt.date.fromisoformat(day)).days >= 7 and (day in settled or day >= orders.START):
                if day not in settled:
                    raw = read(orders.path(day), entry["object"]["sha"])[0]
                    try:
                        if orders.decode(raw, day)["state"] == "complete" and not json.loads(raw).get("negative"):
                            pending.append((day, entry["object"]["sha"]))
                    except (ValueError, KeyError, TypeError, AttributeError):
                        pending.append((day, entry["object"]["sha"]))
                continue
            pending.append((day, entry["object"]["sha"]))
    errors, reports = [], []
    for day, sha in sorted(pending):
        try:
            if ref("main") != main:
                print("Deferred: main advanced")
                return
            count, detail = packet_status(day, sha) if day not in settled else (0, "")
            if day not in settled and count < 3 and (sha == main or not api(f"compare/{main}...{sha}?per_page=1")["ahead_by"]):
                print("INVALID branch without packet commit", day, sha)
                continue
            if count >= 3:
                with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
                    print(f"- INVALID {day} at {sha}. Awaiting corrected packet.", file=out)
                print("Quarantined INVALID", day, sha)
                continue
            url = deliver(day, sha, main)
            print(day, url)
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
                print(f"- {day} {url} from {sha}", file=out)
        except InvalidPacket as exc:
            description = failure_status(count, exc)
            if ref(PREFIX + day) == sha:
                # A branch created without a packet commit may still point at main.
                if sha != main and api(f"compare/{main}...{sha}?per_page=1")["ahead_by"] > 0:
                    reports.append(dict(day=day, sha=sha, description=description))
                else:
                    print("Missing independent packet commit", day)
            print(day, sha, description)
            errors.append(day)
        except Exception as exc:
            print("FAILED", day, sha, str(exc)[:240])
            errors.append(day)
    if reports:
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print("reports=" + json.dumps(reports), file=out)
    if errors:
        raise RuntimeError("unresolved acquisition days " + ", ".join(errors))
    if not pending:
        print("No packets. Daily missing-input check belongs to Delivery supervisor.")


if __name__ == "__main__":
    run()
