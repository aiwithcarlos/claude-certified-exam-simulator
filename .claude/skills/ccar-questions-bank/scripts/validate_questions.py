#!/usr/bin/env python3
"""Validate a CCAR-F question batch against the skill's success criteria.

Usage: python validate_questions.py questions.json [--count 10]

Exits 0 if the batch passes, 1 otherwise. Prints every problem found so they
can all be fixed in one pass.
"""
import argparse
import json
import re
import sys
from collections import Counter

DOMAINS = {
    "Agentic Architecture & Orchestration",
    "Tool Design & MCP Integration",
    "Claude Code Configuration & Workflows",
    "Prompt Engineering & Structured Output",
    "Context Management & Reliability",
}
REQUIRED = [
    "id", "domain", "difficulty", "scenario", "question", "options",
    "explanation", "sourceHint", "needsHumanVerification",
]
# Multiple-choice items have one key in correctOptionId and options A-D.
# Multiple-response items set responseType "multiple", key 2-3 options in
# correctOptionIds, have options A-E, and say "(Choose TWO.)"/"(Choose THREE.)".
CHOOSE = re.compile(r"\(Choose (TWO|THREE)\.\)\s*$")
CHOOSE_N = {"TWO": 2, "THREE": 3}
BANNED = re.compile(r"\b(all|none) of the above\b", re.I)
# The proof link must end sourceHint (ccar-verify-sources reads it from there).
PROOF_LINK = re.compile(r" — (https://(?:code|platform)\.claude\.com/docs/\S+)$")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--count", type=int, default=10)
    args = ap.parse_args()

    problems = []
    try:
        with open(args.path, encoding="utf-8") as f:
            data = json.load(f)
    except Exception as e:  # invalid JSON is the most important failure
        print(f"INVALID JSON: {e}")
        return 1

    if not isinstance(data, list):
        print("Top level must be a JSON array")
        return 1
    if len(data) != args.count:
        problems.append(f"expected {args.count} questions, found {len(data)}")

    letters, diffs, domains, ids = Counter(), Counter(), set(), set()
    n_single, multi_keys = 0, []
    for i, q in enumerate(data, 1):
        tag = f"Q{i} ({q.get('id', '?')})"
        for k in REQUIRED:
            if k not in q:
                problems.append(f"{tag}: missing field '{k}'")
        if q.get("id") in ids:
            problems.append(f"{tag}: duplicate id")
        ids.add(q.get("id"))
        domains.add(q.get("domain"))
        if q.get("domain") not in DOMAINS:
            problems.append(f"{tag}: domain '{q.get('domain')}' is not one of the 5 official domains")
        if q.get("difficulty") not in {"easy", "medium", "hard"}:
            problems.append(f"{tag}: difficulty must be easy|medium|hard")
        diffs[q.get("difficulty")] += 1

        multiple = q.get("responseType") == "multiple"
        if q.get("responseType") not in (None, "single", "multiple"):
            problems.append(f"{tag}: responseType must be 'single' or 'multiple' when present")
        expected = list("ABCDE") if multiple else list("ABCD")
        opts = q.get("options", [])
        oids = [o.get("id") for o in opts]
        if oids != expected:
            problems.append(f"{tag}: options must have ids {','.join(expected)} in order (got {oids})")

        if multiple:
            keys = q.get("correctOptionIds")
            if "correctOptionId" in q:
                problems.append(f"{tag}: a multiple-response item uses correctOptionIds, not correctOptionId")
            if (not isinstance(keys, list) or not 2 <= len(keys) <= 3
                    or len(set(keys)) != len(keys) or not set(keys) <= set(oids)):
                problems.append(f"{tag}: correctOptionIds must list 2 or 3 distinct option ids")
                keys = []
            elif keys != sorted(keys):
                problems.append(f"{tag}: correctOptionIds must be sorted (got {keys})")
            choose = CHOOSE.search(q.get("question", ""))
            if not choose:
                problems.append(f"{tag}: a multiple-response stem must end with '(Choose TWO.)' or '(Choose THREE.)'")
            elif keys and CHOOSE_N[choose.group(1)] != len(keys):
                problems.append(f"{tag}: stem says Choose {choose.group(1)} but {len(keys)} options are keyed")
            multi_keys.append(tuple(keys))
        else:
            keys = [q.get("correctOptionId")]
            if "correctOptionIds" in q:
                problems.append(f"{tag}: a multiple-choice item uses correctOptionId, not correctOptionIds")
            if q.get("correctOptionId") not in oids:
                problems.append(f"{tag}: correctOptionId not among options")
            if CHOOSE.search(q.get("question", "")):
                problems.append(f"{tag}: a multiple-choice stem must not say 'Choose TWO/THREE'")
            letters[q.get("correctOptionId")] += 1
            n_single += 1

        texts = [o.get("text", "") for o in opts]
        if any(BANNED.search(t) for t in texts):
            problems.append(f"{tag}: contains an 'all/none of the above' option")
        if texts and all(texts) and keys and set(keys) <= set(oids):
            lens = [len(t) for t in texts]
            keyed = [l for j, l in enumerate(lens) if oids[j] in keys]
            others = [l for j, l in enumerate(lens) if oids[j] not in keys]
            if others and sum(keyed) / len(keyed) > 1.5 * (sum(others) / len(others)):
                problems.append(f"{tag}: correct option(s) much longer than distractors (length giveaway)")
            if max(lens) > 2 * min(lens):
                problems.append(f"{tag}: option lengths differ by more than 2x ({min(lens)}-{max(lens)} chars)")

        exp = q.get("explanation", "")
        for L in expected:
            if not re.search(rf"\b(Option\s+)?{L}\b", exp):
                problems.append(f"{tag}: explanation never mentions option {L}")

        # Every bare option letter in an explanation must be an option reference.
        # The app shuffles option order and rewrites these letters at render
        # time, so a capital letter used for anything else is silently corrupted.
        for m in re.finditer(rf"\b[{expected[0]}-{expected[-1]}]\b", exp):
            prefix = exp[:m.start()]          # parity over the whole prefix, not a window
            before = prefix[-24:]
            after = exp[m.end():m.end() + 2]
            if prefix.count("`") % 2 == 1 or prefix.count('"') % 2 == 1:
                problems.append(
                    f"{tag}: explanation has a quoted/backticked '{m.group()}' at char "
                    f"{m.start()}; option letters must appear bare so they can be remapped")
            if re.search(r"\b(Plan|Grade|Type|Class|Tier|Version|Appendix|Section|"
                         r"Column|Region|Schema|Model|Group|Phase|Track)\s+$", before):
                problems.append(
                    f"{tag}: explanation uses '{before.split()[-1]} {m.group()}' as a label; "
                    f"a bare option letter must only ever refer to an option")
            if after.startswith("'s") or after.startswith("-"):
                problems.append(
                    f"{tag}: explanation has '{m.group()}{after}' - possessive/hyphenated "
                    f"letters do not survive option-order remapping")

        sc = q.get("scenario", "")
        n_sent = len(re.findall(r"[.!?](\s|$)", sc))
        if not 2 <= n_sent <= 6:
            problems.append(f"{tag}: scenario should be ~2-5 sentences (found {n_sent})")
        if not isinstance(q.get("needsHumanVerification"), bool):
            problems.append(f"{tag}: needsHumanVerification must be a boolean")

        link = PROOF_LINK.search((q.get("sourceHint") or "").rstrip())
        if not link:
            problems.append(
                f"{tag}: sourceHint must end with ' — <url>' linking the proof page on "
                f"https://code.claude.com/docs/ or https://platform.claude.com/docs/")
        elif "/cookbook/" in link.group(1) or link.group(1).split("#")[0].endswith(".md"):
            problems.append(
                f"{tag}: proof link must be a reference docs page (no Cookbook, no .md suffix)")

    n = n_single or 1
    for L, c in letters.items():
        if n_single >= 5 and c / n > 0.4:
            problems.append(f"letter {L} is the answer for {c}/{n} multiple-choice questions (>40%)")
    if len(multi_keys) >= 2 and len(set(multi_keys)) == 1:
        problems.append(f"every multiple-response item keys the same set {list(multi_keys[0])}")
    if len(multi_keys) >= 3 and not any("E" in k for k in multi_keys):
        problems.append("no multiple-response item keys option E")
    if len(domains) > 1:
        problems.append(f"batch mixes domains: {sorted(map(str, domains))}")
    if args.count == 10:
        want = {"easy": 2, "medium": 5, "hard": 3}
        if dict(diffs) != want:
            problems.append(f"difficulty mix is {dict(diffs)}, target is {want}")

    print(f"Multiple-choice keys: {dict(sorted(letters.items()))}  "
          f"Multiple-response keys: {[list(k) for k in multi_keys]}  Difficulty: {dict(diffs)}")
    if problems:
        print(f"\n{len(problems)} problem(s):")
        for p in problems:
            print(" -", p)
        return 1
    print("OK: batch passes all checks")
    return 0


if __name__ == "__main__":
    sys.exit(main())