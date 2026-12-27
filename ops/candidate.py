"""Edits of existing records that a deterministic ingest may contain.

The importer creates records and, when a reference or an event is already
archived, appends to it. This module rebuilds the expected bytes and refuses
anything else. See docs/automation/DELIVERY.md, "Edits of existing records".
"""
import json
import re
from urllib.parse import urlsplit

RECORD = r"data/[a-z_]+/[\w-]+\.json"
EDITABLE = r"data/(sources|events)/([\w-]+)\.json"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def inventory(code, files):
    """Path and status shape of an ingest of `code`. Contents are checked separately."""
    for f in files:
        edit = f["status"] == "modified" and re.fullmatch(EDITABLE, f["filename"])
        if not (edit or f["status"] == "added" and re.fullmatch(RECORD, f["filename"])):
            return False
    return any(f["status"] == "added" and f["filename"] == f"data/sources/{code}.json" for f in files)


def normalize(url):
    """Same identity as normalizeUrl in src/pipeline/ingest/match.ts."""
    p = urlsplit(url)
    return f"{p.scheme}://{p.netloc.lower()}{p.path.rstrip('/')}" + ("?" + p.query if p.query else "")


def cited_urls(sidecar):
    """URLs of the references that at least one operation of the sidecar cites."""
    keys = set()
    for op in sidecar["operations"]:
        keys.update(op.get("sources") or [])
        for claim in (op.get("claims") or {}).values():
            keys.update((claim or {}).get("sources") or [])
    keys |= {normalize(k) for k in keys if k.startswith("https://")}
    return {normalize(r["url"]) for r in sidecar["references"]
            if r["key"] in keys or normalize(r["url"]) in keys}


def canonical(record):
    return (json.dumps(record, indent=2, ensure_ascii=False) + "\n").encode()


def appended(old, new, reason):
    require(new[:len(old)] == old and len(new) > len(old), reason)
    return new[len(old):]


def check_edit(path, before, after, sidecar, record_at):
    """`before` and `after` are bytes; `record_at(id)` reads a source of the candidate."""
    match = re.fullmatch(EDITABLE, path)
    require(match and before and after, "unexpected staging path or edit: " + path)
    kind, name = match.groups()
    code = sidecar["source"]["code"]
    old, new = json.loads(before), json.loads(after)
    require(old["id"] == name, "record ID: " + path)
    if kind == "sources":
        require(name != code and code not in old["cited_in"], "citation already present: " + path)
        require({normalize(u) for u in old["urls"]} & cited_urls(sidecar), f"{code} does not cite {path}")
        expected = {**old, "cited_in": [*old["cited_in"], code]}
    else:
        # Enrichment of a pending candidate. Published and reviewed events are never touched.
        require(old["review"]["status"] == "needs_review" and old["timeline_status"] == "pending_integration"
                and old["provenance"] == [], "event is not a pending candidate: " + path)
        sources = appended(old["sources"], new["sources"], "sources are not append-only: " + path)
        notes = appended(old["review"]["notes"], new["review"]["notes"], "notes are not append-only: " + path)
        require(sources[-1] == code and len(set(new["sources"])) == len(new["sources"]),
                "enrichment without its source: " + path)
        for source in sources[:-1]:
            require(code in record_at(source)["cited_in"], f"{source} is not cited by {code}")
        refs = {op["ref"] for op in sidecar["operations"] if op["op"] == "create_event"}
        tag = re.match(r"\[ingest (\S+) ([^\]]+)\] ", notes[0])
        require(tag and tag[1] == code and tag[2] in refs, "enrichment without its ingest marker: " + path)
        require(not any(n.startswith("AI-") for n in notes), "release note in an ingest: " + path)
        expected = {**old, "sources": new["sources"], "review": {**old["review"], "notes": new["review"]["notes"]}}
    require(after == canonical(expected), "edit beyond the deterministic update: " + path)


def check_files(code, files, base, head, read):
    """Validate every changed record. `read(path, ref)` returns (bytes, blob)."""
    require(inventory(code, files), "unexpected staging path or edit")
    sidecar = None
    for f in files:
        path = f["filename"]
        after = read(path, head)[0]
        if f["status"] == "added":
            value = json.loads(after)
            require(value["review"]["status"] == "needs_review" and value["provenance"] == [], "invalid candidate")
            continue
        sidecar = sidecar or json.loads(read(f"sources/incremental/Fonte_{code[1:]}.proposals.json", base)[0])
        require(sidecar["source"]["code"] == code, "sidecar code")
        check_edit(path, read(path, base)[0], after, sidecar,
                   lambda name: json.loads(read(f"data/sources/{name}.json", head)[0]))
