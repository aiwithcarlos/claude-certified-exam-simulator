#!/usr/bin/env python3
"""Deterministic half of the source-verification pipeline (costs no model tokens).

  verify.py plan  --bank B --run DIR [--limit 20] [--ids a,b] [--domain TEXT] [--batch 8]
  verify.py check --run DIR --stage first|second
  verify.py apply --bank B --run DIR [--dry-run] [--remove-disputed] [--allow-mass-removal]
  verify.py links --bank B --run DIR
"""
import argparse
import glob
import json
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import docs  # noqa: E402

URL_AT_END = re.compile(r"\s*(?:—|-)?\s*(https://\S+)\s*$")
FIELDS = ["id", "domain", "responseType", "scenario", "question", "options",
          "correctOptionId", "correctOptionIds", "explanation", "sourceHint"]
AUDIT_EVERY = 10  # one first-pass success in this many also gets a second opinion
MASS_REMOVAL = 0.30


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    os.replace(tmp, path)


def save_bank(path, bank):
    """Keep the file's trailing-newline convention so the diff stays minimal."""
    with open(path, encoding="utf-8") as f:
        newline = f.read().endswith("\n")
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(bank, indent=2, ensure_ascii=False) + ("\n" if newline else ""))
    os.replace(tmp, path)


def linked_url(question):
    m = URL_AT_END.search(question.get("sourceHint") or "")
    return m.group(1) if m and docs.official(m.group(1)) else None


def plan(a):
    if glob.glob(os.path.join(a.run, "batch-*.json")):
        sys.exit(f"{a.run} already holds a plan; use a new run directory")
    bank = load(a.bank)
    if a.ids:
        wanted = {i.strip() for i in a.ids.split(",")}
        missing = wanted - {q["id"] for q in bank}
        if missing:
            sys.exit(f"unknown ids: {sorted(missing)}")
        chosen = [q for q in bank if q["id"] in wanted]
    else:
        chosen = [q for q in bank if not linked_url(q)]
        if a.domain:
            chosen = [q for q in chosen if a.domain.lower() in q["domain"].lower()]
    pending = len(chosen)
    if a.limit:
        chosen = chosen[:a.limit]
    # Same-domain questions share doc pages, so keep them in the same batch.
    chosen.sort(key=lambda q: (q["domain"], q["id"]))
    os.makedirs(a.run, exist_ok=True)
    batches = [chosen[i:i + a.batch] for i in range(0, len(chosen), a.batch)]
    for n, batch in enumerate(batches, 1):
        save(os.path.join(a.run, f"batch-{n}.json"), [{k: q[k] for k in FIELDS if k in q} for q in batch])
    print(f"bank={len(bank)} matching={pending} selected={len(chosen)} batches={len(batches)}")
    for n, batch in enumerate(batches, 1):
        print(f"  batch-{n}.json -> first-{n}.json  ({len(batch)} questions)")


def inputs(run, prefix):
    found = {}
    for path in sorted(glob.glob(os.path.join(run, f"{prefix}-*.json"))):
        for q in load(path):
            found[q["id"]] = q
    return found


def results(run, stage):
    found, broken = {}, []
    for path in sorted(glob.glob(os.path.join(run, f"{stage}-*.json"))):
        try:
            for r in load(path):
                found[r["id"]] = r
        except (ValueError, KeyError, TypeError) as e:
            broken.append(f"{os.path.basename(path)}: {e}")
    return found, broken


def answer_set(value):
    """Normalize a key or answer to a sorted tuple of letters.

    Accepts "B", ["B", "E"], or "B,E" so multiple-choice and multiple-response
    items compare the same way.
    """
    if isinstance(value, str):
        value = re.split(r"[\s,]+", value.strip())
    if not isinstance(value, list):
        return ()
    return tuple(sorted({str(v).strip().upper() for v in value if str(v).strip()}))


def key_of(question):
    """The question's key: correctOptionIds for multiple-response, else correctOptionId."""
    if question.get("responseType") == "multiple":
        return answer_set(question.get("correctOptionIds"))
    return answer_set(question.get("correctOptionId"))


def problems(result, question, cache):
    """Why a VERIFIED result cannot be trusted; empty list means it passes."""
    out = []
    url, evidence = result.get("primary_url"), result.get("evidence") or []
    if not url or not evidence:
        return ["no primary_url or evidence"]
    key = key_of(question)
    if not key or answer_set(result.get("my_answer")) != key:
        out.append("reviewer's own answer differs from the key")
    if url.split("#")[0] not in {str(e.get("url", "")).split("#")[0] for e in evidence}:
        out.append("no quote comes from primary_url")
    for u in [url] + [e.get("url", "") for e in evidence]:
        try:
            text, anchors = docs.page(u, cache)
        except docs.FetchError as e:
            out.append(str(e))
            continue
        anchor = u.partition("#")[2]
        if anchor and anchor not in anchors:
            out.append(f"anchor not found: {u}")
    for e in evidence:
        try:
            text, _ = docs.page(e["url"], cache)
        except (docs.FetchError, KeyError):
            continue
        quote = docs.normalize(e.get("quote", ""))
        if len(quote) < 15 or quote not in docs.normalize(text):
            out.append(f"quote not on page: {e['url']} :: {quote[:70]}")
    return out


def judge(run, stage):
    """Map id -> pass | reject | invalid | error | missing, plus details."""
    asked = inputs(run, "batch" if stage == "first" else "review")
    got, broken = results(run, stage)
    cache = os.path.join(run, "cache")
    verdicts, details = {}, {}
    for qid, q in asked.items():
        r = got.get(qid)
        if r is None:
            verdicts[qid] = "missing"
        elif r.get("verdict") == "NOT_VERIFIED":
            verdicts[qid] = "reject"
        elif r.get("verdict") == "VERIFIED":
            issues = problems(r, q, cache)
            verdicts[qid] = "invalid" if issues else "pass"
            details[qid] = issues
        else:
            verdicts[qid] = "error"
    return asked, got, verdicts, details, broken


def check(a):
    asked, got, verdicts, details, broken = judge(a.run, a.stage)
    if not asked:
        sys.exit(f"nothing to check for stage {a.stage}")
    for line in broken:
        print("unreadable result file:", line)
    for qid, v in verdicts.items():
        print(f"{qid} {v}")
        for issue in details.get(qid, []):
            print("    -", issue)
    if a.stage != "first":
        return
    passes = sorted(q for q, v in verdicts.items() if v == "pass")
    audit = set(passes[AUDIT_EVERY // 2::AUDIT_EVERY])
    again = [q for q in sorted(asked) if verdicts[q] in ("reject", "invalid") or q in audit]
    for old in glob.glob(os.path.join(a.run, "review-*.json")):
        os.remove(old)
    size = 8
    for n in range(0, len(again), size):
        batch = []
        for qid in again[n:n + size]:
            leads = [e.get("url") for e in got[qid].get("evidence") or []]
            if got[qid].get("primary_url"):
                leads.append(got[qid]["primary_url"])
            # Pages already found save search tokens; the first verdict is withheld
            # so the second reviewer is not anchored on it.
            batch.append({**asked[qid], "candidate_pages": sorted({u for u in leads if u})})
        save(os.path.join(a.run, f"review-{n // size + 1}.json"), batch)
    count = (len(again) + size - 1) // size
    print(f"pass={len(passes)} second_review={len(again)} (audit={len(audit)}) review_files={count}")
    for n in range(1, count + 1):
        print(f"  review-{n}.json -> second-{n}.json")


def decide(first, second, primary):
    """verified | disputed | removed | skipped"""
    if first in ("error", "missing"):
        return "skipped"
    if second is None:
        decision = "verified" if first == "pass" else "skipped"
    elif second == "pass":
        decision = "verified" if first == "pass" else "disputed"
    elif second == "reject":
        decision = "disputed" if first == "pass" else "removed"
    else:  # a second review that failed or never arrived settles nothing
        decision = "skipped"
    if decision == "verified" and "/cookbook/" in (primary or ""):
        decision = "disputed"  # example material, not reference documentation
    return decision


def label(url):
    if "/cookbook/" in url:
        return "Claude Cookbook"
    if "/agent-sdk/" in url:
        return "Agent SDK docs"
    if url.startswith("https://code.claude.com/"):
        return "Claude Code docs"
    return "Claude Platform docs"


def hint(old, url):
    topic = URL_AT_END.sub("", old or "").strip()
    topic = re.sub(r"^[^:]{0,60}(docs|Cookbook|documentation)[^:]{0,40}:\s*", "", topic)
    return f"{label(url)}: {topic or 'supporting documentation'} — {url}"


def apply(a):
    asked, first, v1, _, _ = judge(a.run, "first")
    if not asked:
        sys.exit("no plan in this run directory")
    _, second, v2, _, _ = judge(a.run, "second")
    outcome = {}
    for qid in asked:
        s = v2.get(qid)
        chosen = second.get(qid) if s == "pass" else first.get(qid)
        url = (chosen or {}).get("primary_url") if "pass" in (s, v1[qid]) else None
        decision = decide(v1[qid], s, url)
        if decision == "disputed" and a.remove_disputed:
            decision = "removed"
        outcome[qid] = (decision, url)
    count = {k: sum(d == k for d, _ in outcome.values()) for k in ("verified", "disputed", "removed", "skipped")}
    decided = len(outcome) - count["skipped"]
    print(" ".join(f"{k}={n}" for k, n in count.items()))
    for qid, (d, url) in sorted(outcome.items()):
        print(f"{qid} {d} {url or ''}")
    if (not a.dry_run and not a.allow_mass_removal and count["removed"] > 2
            and count["removed"] > MASS_REMOVAL * decided):
        sys.exit("STOP: unusually high removal rate; nothing written. Ask the user, "
                 "then rerun with --allow-mass-removal if they agree.")

    bank = load(a.bank)
    kept, removed = [], []
    for q in bank:
        decision, url = outcome.get(q["id"], ("skipped", None))
        if decision == "removed":
            removed.append(q)
            continue
        if decision in ("verified", "disputed"):
            q["sourceHint"] = hint(q["sourceHint"], url)
            q["needsHumanVerification"] = decision == "disputed"
        kept.append(q)
    if a.dry_run:
        print(f"dry run: bank would go {len(bank)} -> {len(kept)}")
        return
    save_bank(a.bank, kept)
    if removed:
        save(os.path.join(a.run, "removed.json"), removed)

    report = [f"# Source verification\n\nBank: {len(bank)} -> {len(kept)} questions\n"]
    for kind in ("removed", "disputed", "skipped", "verified"):
        ids = sorted(q for q, (d, _) in outcome.items() if d == kind)
        report.append(f"\n## {kind} ({len(ids)})\n")
        for qid in ids:
            r = second.get(qid) or first.get(qid) or {}
            line = f"- {qid} {outcome[qid][1] or ''}".rstrip()
            if kind != "verified" and r.get("reasoning"):
                line += f": {r['reasoning']}"
            report.append(line + "\n")
    report.append("\n## Explanation issues (not edited)\n")
    for qid, (decision, _) in sorted(outcome.items()):
        notes = (second.get(qid) or {}).get("explanation_issues") or (first.get(qid) or {}).get("explanation_issues")
        if notes and decision != "removed":
            report.append(f"- {qid}: {notes}\n")
    path = os.path.join(a.run, "report.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write("".join(report))
    left = sum(not linked_url(q) for q in kept)
    print(f"bank {len(bank)} -> {len(kept)}; still unlinked: {left}; report: {path}")


def links(a):
    bank, cache, bad, total = load(a.bank), os.path.join(a.run, "cache"), [], 0
    for q in bank:
        url = linked_url(q)
        if not url:
            continue
        total += 1
        try:
            _, anchors = docs.page(url, cache)
            anchor = url.partition("#")[2]
            if anchor and anchor not in anchors:
                bad.append((q["id"], f"anchor not found: {url}"))
        except docs.FetchError as e:
            bad.append((q["id"], str(e)))
    for qid, why in bad:
        print(qid, why)
    print(f"linked={total} broken={len(bad)} unlinked={len(bank) - total}")
    if bad:
        print("re-verify with: plan --ids " + ",".join(q for q, _ in bad))
        sys.exit(1)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--bank", required=True)
    p.add_argument("--run", required=True)
    p.add_argument("--limit", type=int, default=20, help="0 = no limit")
    p.add_argument("--ids")
    p.add_argument("--domain")
    p.add_argument("--batch", type=int, default=8)
    p.set_defaults(fn=plan)
    c = sub.add_parser("check")
    c.add_argument("--run", required=True)
    c.add_argument("--stage", choices=["first", "second"], required=True)
    c.set_defaults(fn=check)
    y = sub.add_parser("apply")
    y.add_argument("--bank", required=True)
    y.add_argument("--run", required=True)
    y.add_argument("--dry-run", action="store_true")
    y.add_argument("--remove-disputed", action="store_true")
    y.add_argument("--allow-mass-removal", action="store_true")
    y.set_defaults(fn=apply)
    k = sub.add_parser("links")
    k.add_argument("--bank", required=True)
    k.add_argument("--run", required=True)
    k.set_defaults(fn=links)
    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
