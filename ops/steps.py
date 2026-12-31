"""One bounded contribution per worker. Only trusted main materializes PRs."""
import datetime as dt
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit

import acquisition as ac
import orders
from precheck import facts, matches, near
from supervisor import REPO, ROME, api, pages, read, receipt

WORK = "docs/automation/work/"
MAIN = os.getenv("GITHUB_SHA")
TODAY = dt.datetime.now(ROME).date().isoformat()
RECOVERY_DAYS = 14


class InvalidOrder(ValueError):
    """The order itself is defective: no contribution of the worker can fix it."""


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()[:16]


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def put(branch, parent, files, message):
    """Fast-forward only. A concurrent write makes the update fail, never replace it."""
    root = api("git/commits/" + (parent or MAIN))["tree"]["sha"]
    tree = ac.post("git/trees", base_tree=root, tree=[
        dict(path=p, type="blob", mode="100644", content=v) for p, v in files.items()])
    tip = ac.post("git/commits", tree=tree["sha"], parents=[parent or MAIN], message=message)["sha"]
    check(ac.ref("main") == MAIN and ac.ref(branch) == parent, "moving base")
    if parent:
        subprocess.run(["gh", "api", "-X", "PATCH", "repos/" + REPO + "/git/refs/heads/" + branch,
                        "-f", "sha=" + tip, "-F", "force=false", "--silent"], check=True, timeout=420)
    else:
        ac.post("git/refs", ref="refs/heads/" + branch, sha=tip)
    ac.verify_pair(tip, files)
    return tip


def output(step, key, job):
    return WORK + key + "-" + digest(encode(job)) + (".body.md" if step in ("it", "en") else ".out.json")


def request(kind, step, key, payload, validate, limit, replay_only=False, hints=None):
    """Derive output path from the expected input, never from a branch instruction.

    Hints help the worker but stay out of the path: they follow the archive, and a new
    import must not orphan an output already written.
    """
    branch = "automation/steps-" + kind
    tip = ac.ref(branch)
    path = WORK + kind + ".in.json"
    job = dict(step=step, key=key, **payload)
    if step != "idle":
        out = output(step, key, job)
        job.update(output=out, max_bytes=limit, **(hints or {}))
        raw, blob = read(out, tip) if tip else (None, None)
        if raw is not None:
            try:
                check(0 < len(raw) <= limit, "output size")
                value = raw.decode() if out.endswith(".md") else json.loads(raw)
                result = validate(value)
                print("validated", step, key, tip)
                return result
            except (ValueError, KeyError, TypeError, IndexError, AttributeError) as exc:
                job["replace_sha"] = blob
                job["feedback"] = ("Correggi: " + str(exc)[:65])
    if replay_only:
        print("not replayed", step, key, job.get("feedback", "no stored output"))
        return None
    content = encode(job)
    check(len(content.encode()) <= 4096, "oversized " + step)
    if not tip or read(path, tip)[0] != content.encode():
        put(branch, tip, {path: content}, "work: " + step + " " + key)
    print("waiting", kind, step, key, job.get("feedback", ""))


def idle(kind):
    request(kind, "idle", kind, {}, None, 0)


def url(u):
    p = urlsplit(u)
    check(p.scheme == "https" and p.hostname and not p.username and not p.password
          and not re.search(r"[\s<>]", u), "HTTPS URL")
    params = sorted((k, v) for k, v in parse_qsl(p.query) if not k.lower().startswith("utm_"))
    return (p.hostname.removeprefix("www."), p.path.rstrip("/"), urlencode(params))


def catalogue():
    docs = [json.loads(p.read_bytes()) for pat in ("data/events/*.json", "sources/incremental/*.proposals.json")
            for p in Path(".").glob(pat)]
    for pr in pages("pulls?state=open&base=main"):
        if receipt(pr) and pr["head"]["ref"].startswith("research/fonte-"):
            for f in pages(f"pulls/{pr['number']}/files"):
                if re.fullmatch(r"sources/incremental/Fonte_\d+\.proposals\.json", f["filename"]):
                    docs.append(json.loads(read(f["filename"], pr["head"]["sha"])[0]))
    corpus = [item for doc in docs for item in facts(doc)]
    for item in corpus:
        item["urls"] = [url(u) for u in item["urls"] if u.startswith("https://")]
    return corpus


def entry(c, name="candidate"):
    """A candidate in the form used by the deduplication corpus."""
    return dict(id=name, date=c["date"], title=ac.field(c, "title"),
                urls=[url(c[k]) for k in ("primary", "crosscheck")])


def choose(items, corpus, window):
    """Every candidate that is well formed and new, also with respect to the others."""
    check(isinstance(items, list) and 1 <= len(items) <= 3, "1-3 candidates")
    novel, rejected, malformed = [], [], None
    for c in items:
        try:
            new = entry(c, "new")
            check(new["urls"][0][0] != new["urls"][1][0]
                  and window["start"] <= ac.iso(c["date"]) <= window["end"], "hosts or date")
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            malformed = malformed or exc
            continue
        hits = matches(new, corpus + [entry(n) for n in novel])
        if hits:
            rejected.append(hits[0][0])
        else:
            novel.append({k: c[k] for k in ("title", "date", "primary", "crosscheck")})
    if novel:
        return novel
    if malformed:
        raise malformed
    raise ValueError("Duplicati " + ", ".join(rejected) + ". Cambia candidato.")


def recent(corpus, window, budget=2400):
    """Titles already covered in the window, newest first, within a byte budget."""
    rows = sorted({(i["date"], i["title"]) for i in corpus
                   if i["date"] and i["title"] and window["start"] <= i["date"] <= window["end"]}, reverse=True)
    titles, used = [], 0
    for date, title in rows:
        row = date[5:] + " " + title[:80]
        used += len(encode(row).encode()) + 1
        if used > budget:
            break
        titles.append(row)
    return dict(archived=titles, archived_omitted=len(rows) - len(titles)) if rows else {}


def verify_payload(order, candidate):
    schema = dict(title="", date=candidate["date"], fact="", type="NEW_POLICY|NEW_EVENT", level="E1|E2",
                  themes=[], geography="", basis="", limits="", dedup="", related=[],
                  references=[dict(title="", publisher="", date="", locator="")]*2)
    return dict(candidate=candidate, schema=schema, themes=order["themes"],
                context=order.get("reason", "")[:250])


def withdrawn(order, candidate, key, corpus):
    """The worker compared the candidate with the archive and reported it as already covered."""
    tip = ac.ref("automation/steps-A")
    raw = read(output("verify", key, dict(step="verify", key=key, **verify_payload(order, candidate))), tip)[0] if tip else None
    try:
        value = json.loads(raw or b"{}")
        return bool(value["duplicate_of"] in {i["id"] for i in corpus} and ac.field(value, "reason"))
    except (ValueError, KeyError, TypeError):
        return False


def compared(op, corpus):
    """Every close record must be named in dedup or related, so the comparison is explicit."""
    for hit in near(dict(id=None, date=op["date"], title=op["title"], text=op["fact"]), corpus):
        check(any(re.search(re.escape(i) + r"(?!\d)", op["dedup"]) or i in op["related"] for i in hit["ids"]),
              "in dedup confronta " + hit["ids"][-1] + " o usa duplicate_of")


def acquisition():
    tip = ac.ref("automation/steps-A")
    prior = orders.carry_day(read(WORK + "A.in.json", tip)[0], TODAY) if tip else None
    waiting = False
    if prior:
        try:
            waiting = process_day(prior)
        except InvalidOrder as exc:
            # A defective past order must not consume the slots of the following days.
            print("INVALID order", prior, exc)
    try:
        if not waiting:
            process_day(TODAY)
    finally:
        recover(tip, (prior, TODAY))


def recover(tip, handled):
    """Complete past days from contributions already stored. Never assigns new work."""
    if not tip:
        return
    first = (dt.date.fromisoformat(TODAY) - dt.timedelta(days=RECOVERY_DAYS)).isoformat()
    names = [x["name"] for x in api("contents/" + WORK.rstrip("/") + "?ref=" + tip)]
    days = {m[1] for n in names if (m := re.fullmatch(r"A-(\d{4}-\d\d-\d\d)-[0-9a-f]{16}\.out\.json", n))}
    for day in sorted(days):
        if max(first, orders.START) <= day < TODAY and day not in handled:
            try:
                process_day(day, replay_only=True)
            except InvalidOrder as exc:
                print("INVALID order", day, exc)


def trusted_order(day, tip):
    """Decode an order and derive its dates from the archive at its base, never from the order."""
    try:
        order = orders.decode(read(orders.path(day), tip)[0], day)
        if order["state"] == "complete":
            return order
        window = order["window"]
        check(ac.iso(window["start"]) <= ac.iso(window["end"]) <= day, "window")
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise InvalidOrder(str(exc)) from exc
    base = order["base"]
    if api("compare/" + base + "..." + MAIN + "?per_page=1")["behind_by"]:
        raise InvalidOrder("base outside main")
    number, previous_end, cutoff = ac.archive_baseline(base)
    if order.get("baseline") != f"S{number}":
        raise InvalidOrder("baseline is not the latest source at base")
    try:
        ac.require_overlap(previous_end, window["start"])
        check(cutoff <= window["end"], "coverage")
    except ValueError as exc:
        raise InvalidOrder(str(exc)) from exc
    return dict(order, previous_end=previous_end, cutoff=cutoff)


def process_day(day, replay_only=False):
    # Rebuild from the dated packet and validated collection, never trust the pointer payload.
    branch = ac.PREFIX + day
    tip = ac.ref(branch)
    if not tip:
        return idle("A") if day == TODAY else False
    path = orders.path(day)
    try:
        order = trusted_order(day, tip)
    except InvalidOrder:
        if day == TODAY:
            # Never leave a request open that cannot be satisfied, and fail visibly.
            idle("A")
        raise
    if order["state"] == "complete":
        return idle("A") if day == TODAY else False
    window = order["window"]
    corpus = catalogue()
    key = "A-" + day
    progress = order.get("progress", [])
    candidates = None

    def novel(items):
        live = [c for c in items if not withdrawn(order, c, key, corpus)]
        check(live, "Duplicati confermati. Cambia candidato.")
        return live

    if len(progress) >= 2 and all(isinstance(x, dict) and x.get("url") for x in progress[:2]):
        try:
            candidates = novel(choose([dict(title=progress[0]["fact"], date=progress[0]["date"],
                                            primary=progress[0]["url"], crosscheck=progress[1]["url"])], corpus, window))
        except (ValueError, KeyError):
            pass

    def select(obj):
        if "negative" in obj:
            value = dict(order, state="complete", negative=obj["negative"])
            orders.decode(encode(value), day)
            return value
        return novel(choose(obj["candidates"], corpus, window))

    if not candidates:
        candidates = request("A", "collect", key, dict(window=window,
            schema={"candidates": [dict(title="", date="", primary="", crosscheck="")]},
            alternative=dict(negative=dict(sources=["https://...", "https://..."], dedup="", reason=""))), select, 2048, replay_only=day != TODAY,
            hints=recent(corpus, window))
    if not candidates or (day != TODAY and "negative" in candidates):
        return False
    if "negative" in candidates:
        complete = candidates
        complete["dedup_incomplete"] = False
    else:
        complete = verified(order, candidates, corpus, day, replay_only)
    if complete:
        # previous_end stays out of the packet: the writer derives it again from current main.
        for old in ("recent", "reason", "progress", "instructions", "schema", "previous_end"):
            complete.pop(old, None)
        put(branch, tip, {path: encode(complete)}, "work: complete " + key)
        if day == TODAY:
            idle("A")
        return False
    return True


def verified(order, candidates, corpus, day, replay_only):
    """One verify step per candidate. The packet holds every operation that passed."""
    key = "A-" + day

    def packet(operations):
        return dict(order, state="complete", dedup_incomplete=False,
                    delivery=dict(version=1, baseline=order["baseline"], operations=operations))

    def step(candidate, replay):
        others = [entry(c) for c in candidates if c is not candidate]

        def verify(op):
            refs = op["references"]
            check(len(refs) == 2 and op["date"] == candidate["date"], "date or references")
            for r, k in zip(refs, ("primary", "crosscheck")):
                r["url"] = candidate[k]
            check(set(op["themes"]) <= set(order["themes"]), "unknown theme")
            for code in op["related"]:
                check(re.fullmatch(r"(?:TL-\d{4}|EXT-\d{3})", code)
                      and Path("data/events", code + ".json").is_file(), "related ID")
            choose([dict(candidate, title=op["title"])], corpus + others, order["window"])
            compared(op, corpus)
            ac.render(packet(done + [op]), day)
            return op

        close = [dict(id=h["ids"][-1], date=h["date"], title=h["title"][:90])
                 for h in near(dict(id=None, date=candidate["date"], title=candidate["title"]), corpus)]
        hints = dict(near=close, alternative=dict(duplicate_of="", reason="")) if close else None
        return request("A", "verify", key, verify_payload(order, candidate), verify, 2048, replay_only=replay, hints=hints)

    done, missing = [], []
    for candidate in candidates:
        operation = step(candidate, True)
        if operation:
            done.append(operation)
        else:
            missing.append(candidate)
    # A past day closes with what it has: waiting would take the slots of today.
    if done and (not missing or day != TODAY):
        return packet(done)
    if missing and not replay_only:
        # A candidate that keeps failing must not hide the ones never tried.
        tip = ac.ref("automation/steps-A")
        tried = [bool(tip and read(output("verify", key, dict(step="verify", key=key, **verify_payload(order, c))), tip)[0])
                 for c in missing]
        step(missing[tried.index(False) if False in tried else 0], False)
    return None


def evidence(packet):
    refs = packet["references"]
    check(isinstance(refs, list) and 2 <= len(refs) <= 8, "2-8 references")
    hosts = set()
    for r in refs:
        hosts.add(url(r["url"])[0])
        for k in ("title", "publisher", "claim", "locator"):
            ac.field(r, k)
        check(r.get("date") is None or re.fullmatch(r"\d{4}(-\d\d(-\d\d)?)?", r["date"]), "reference date")
    check(len(hosts) > 1 and len({url(r["url"]) for r in refs}) == len(refs), "distinct references")
    check(isinstance(packet["limits"], list) and packet["limits"] and
          all(isinstance(s, str) and s.strip() for s in packet["limits"]), "limits")
    ac.field(packet, "topic")
    check(ac.iso(packet["checked"]) <= TODAY, "checked date")
    return packet


# Sent with the order, so the scheduled prompt stays the same.
SUMMARY_RULE = dict(sintesi="Max 40 parole (50 in inglese), chiara da sola, senza codici EXT/TL/G o apici inversi")


def manuscript(raw, count, lang, original=None):
    raw = raw.replace("\r\n", "\n").strip()
    title, summary, body = re.split(r"\n\s*\n", raw, maxsplit=2)
    check(title.startswith("# ") and title[2:].strip() and "\n" not in title and "\n" not in summary,
          "# titolo, riga vuota, sintesi, riga vuota, corpo")
    most = 40 if lang == "it" else 50
    check(len(summary.split()) <= most and not re.search(r"`|\b(EXT|TL|G)-\d", summary),
          f"sintesi: max {most} parole, senza codici")
    check(len(body) >= 900 and body.startswith("## ") and len(re.findall(r"(?m)^## ", body)) >= 3,
          "body >=900 chars and >=3 sections")
    check(("## Limiti" if lang == "it" else "## Limits") in body, "limits section")
    check(not re.search(r"(?m)^# |^---|<|https?://|\]\(", body), "no HTML, links or metadata")
    marks = re.findall(r"\[R[^\]]*\]", body)
    check(set(marks) == {f"[R{i}]" for i in range(1, count+1)}, "cite all and only listed [Rn]")
    if original:
        check(marks == re.findall(r"\[R[^\]]*\]", original[2]), "citation order changed")
    return [title[2:].strip(), summary.strip(), body.strip()]


def pair(packet, it, en):
    key, day = packet["id"], packet["checked"]
    refs = [dict(url=r["url"], title=r["title"], publisher=r["publisher"],
                 published=r.get("date"), accessed=day) for r in packet["references"]]
    result = {}
    for lang, parts in (("it", it), ("en", en)):
        header = dict(id=key, lang=lang, title=parts[0], summary=parts[1])
        if lang == "it":
            header.update(fixture=False, date=day, updated=None, references=refs,
                          generated_by=dict(kind="ai", tool="ChatGPT Task B", run_date=day),
                          links=dict(events=[], entities=[], relationships=[], hypotheses=[]),
                          review=dict(status="needs_review", notes=[]))
        else:
            header.update(translation=dict(status="machine", source_hash=digest(encode(it)),
                                           target_hash=digest(encode(en))))
        # Keep review and translation states visible to line-oriented consumers.
        lines = []
        for name, value in header.items():
            if name in ("review", "translation"):
                lines.append(name + ":")
                lines.extend("  " + k + ": " + encode(v) for k, v in value.items())
            else:
                lines.append(name + ": " + encode(value))
        front = "\n".join(lines)
        result[f"content/articles/{key}.{lang}.md"] = f"---\n{front}\n---\n\n{parts[2]}\n"
    return result


def article(key, sha, packet):
    evidence(packet)
    brief = {k: packet[k] for k in ("topic", "limits", "references", "checked")}
    raw = request("B", "it", key + "-it-" + sha, dict(evidence=brief),
                  lambda s: manuscript(s, len(packet["references"]), "it"), 3300, hints=SUMMARY_RULE)
    if not raw:
        return
    en = request("B", "en", key + "-en-" + sha, dict(italian="# " + "\n\n".join(raw)),
                 lambda s: manuscript(s, len(packet["references"]), "en", raw), 4000, hints=SUMMARY_RULE)
    if not en:
        return
    files = pair(packet, raw, en)
    branch = "research/article-" + key
    check(ac.ref("automation/evidence-" + key) == sha and not ac.history(branch), "evidence or PR moved")
    tip = ac.ref(branch) or put(branch, None, files, "feat(editorial): draft " + key + " from " + sha)
    ac.verify_pair(tip, files)
    diff = api(f"compare/{MAIN}...{tip}")["files"]
    check(len(diff) == 2 and {f["filename"] for f in diff if f["status"] == "added"} == set(files), "article diff")
    check(ac.ref("main") == MAIN and ac.ref(branch) == tip and ac.ref("automation/evidence-" + key) == sha,
          "branch moved")
    if not ac.history(branch):
        ac.post("pulls", base="main", head=branch, draft=False, title="feat(editorial): " + key + " IT/EN",
                body=f"Evidence {sha}. AI draft, machine translation. Verify sources, claims and limits before release.")
    prs = ac.history(branch)
    check(len(prs) == 1 and prs[0]["state"] == "open" and not prs[0]["draft"]
          and prs[0]["head"]["sha"] == tip and receipt(prs[0]), "article receipt")
    print("PR_VERIFIED", prs[0]["html_url"], tip)
    idle("B")


def editorial():
    ids = {p.name[:8] for p in Path("content/articles").glob("ART-????.it.md")}
    slots = set()
    used = set(ids)
    for row in sorted(api("git/matching-refs/heads/automation/evidence-ART-"), key=lambda x: x["ref"]):
        match = re.fullmatch(r"refs/heads/automation/evidence-(ART-\d{4})", row["ref"])
        if not match:
            continue
        key = match[1]
        used.add(key)
        sha = row["object"]["sha"]
        packet = json.loads(read(f"docs/automation/evidence/{key}.json", sha)[0])
        check(packet["id"] == key, "packet ID")
        slots.add(packet.get("slot", packet["checked"]))
        if key in ids or ac.history("research/article-" + key):
            continue
        return article(key, sha, packet)
    for pr in pages("pulls?state=all&base=main"):
        if receipt(pr) and re.fullmatch(r"research/article-ART-\d{4}", pr["head"]["ref"]):
            used.add(pr["head"]["ref"][-8:])
    used.update(r["ref"][-8:] for r in api("git/matching-refs/heads/research/article-ART-")
                if re.fullmatch(r"refs/heads/research/article-ART-\d{4}", r["ref"]))
    day = dt.date(2026, 12, 21)
    while day.isoformat() <= TODAY and (day.weekday() not in (0, 2, 4) or day.isoformat() in slots):
        day += dt.timedelta(days=1)
    if day.isoformat() > TODAY:
        return idle("B")
    key = f"ART-{max([int(i[4:]) for i in used if re.fullmatch(r'ART-[0-9]{4}', i)] or [0])+1:04d}"
    titles = []
    for path in sorted(Path("content/articles").glob("ART-????.it.md"), reverse=True)[:12]:
        titles.extend(s[:110] for s in path.read_text().splitlines() if s.startswith("title:"))
    def research(obj):
        check(day.isoformat() <= obj["checked"] <= TODAY, "evidence date")
        check(obj["topic"].casefold() not in " ".join(titles).casefold(), "duplicate topic")
        return evidence(dict(id=key, base=MAIN, slot=day.isoformat(), **{
            k: obj[k] for k in ("topic", "checked", "references", "limits")}))
    packet = request("B", "research", key + "-" + day.isoformat(), dict(slot=day.isoformat(), recent=titles,
        schema=dict(topic="", checked="", limits=[""], references=[dict(url="", title="", publisher="",
        date=None, claim="", locator="")])), research, 3000)
    if packet:
        sha = put("automation/evidence-" + key, None,
                  {f"docs/automation/evidence/{key}.json": encode(packet)}, "work: evidence " + key)
        article(key, sha, packet)


if __name__ == "__main__":
    import sys
    check(os.environ["GITHUB_REPOSITORY"] == REPO and os.environ["GITHUB_REF"] == "refs/heads/main", "main only")
    if MAIN == ac.ref("main"):
        {"A": acquisition, "B": editorial}[sys.argv[1]]()
