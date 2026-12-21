"""Contract shared by the daily acquisition worker, supervisor and writer."""
import datetime as dt
import json
import re
from urllib.parse import urlsplit

START = "2026-12-21"


def path(day):
    return f"docs/automation/work/A-{day}.json"


def decode(data, day):
    if not data or len(data) >= 100000:
        raise ValueError("missing or oversized order")
    order = json.loads(data)
    if not isinstance(order, dict) or order.get("day") != day or not re.fullmatch("[a-f0-9]{40}", str(order.get("base"))):
        raise ValueError("order day or base")
    if order.get("state") not in ("ready", "partial", "complete"):
        raise ValueError("invalid state")
    if order["state"] == "complete":
        window = order["window"]
        if not (dt.date.fromisoformat(window["start"]) <= dt.date.fromisoformat(window["end"]) <= dt.date.fromisoformat(day)):
            raise ValueError("invalid order window")
        if order.get("negative") is not None:
            negative = order["negative"]
            sources = negative["sources"]
            if (order.get("delivery") or not isinstance(sources, list) or len(set(sources)) < 2
                    or any(not u.startswith("https://") or not urlsplit(u).hostname for u in sources)
                    or not negative["dedup"].strip() or not negative["reason"].strip()
                    or not order["window"]["start"] <= order["window"]["end"] <= day):
                raise ValueError("incomplete negative evidence")
        elif not isinstance(order.get("delivery"), dict) or not order["delivery"]:
            raise ValueError("missing delivery")
    return order


def carry_day(raw, today):
    """Only the currently assigned verify can cross two Rome midnights."""
    if not raw or len(raw) > 4096:
        return None
    try:
        job = json.loads(raw)
        if job.get("step") == "verify" and re.fullmatch(r"A-\d{4}-\d{2}-\d{2}", job["key"]):
            day = job["key"][2:]
            age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(day)).days
            if day >= START and 1 <= age <= 2:
                return day
    except (ValueError, KeyError, TypeError, AttributeError):
        pass
    return None


def phase(order, today):
    if order["state"] != "complete":
        return "gap" if order["day"] < today else order["state"]
    return "negative_pending_review" if order.get("negative") else "complete"


def build(day, base, source, previous, cutoff, recent, themes):
    start = dt.date.fromisoformat(previous) - dt.timedelta(days=3)
    return dict(day=day, base=base, state="ready", baseline=source, cutoff=cutoff,
                window=dict(start=start.isoformat(), end=day),
                themes=sorted(themes), progress=[])
