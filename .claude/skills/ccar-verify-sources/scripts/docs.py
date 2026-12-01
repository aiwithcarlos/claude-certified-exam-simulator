#!/usr/bin/env python3
"""Token-frugal access to the official Anthropic docs, with a shared disk cache.

  docs.py --cache DIR search "stop_reason tool_use loop"
  docs.py --cache DIR show URL[#anchor] [--grep "term term"]

Reviewers use this instead of loading whole pages: output is capped, and a page
fetched by one reviewer is free for every other reviewer in the same run.
Standard library plus curl.
"""
import argparse
import hashlib
import math
import os
import re
import subprocess
import sys
from html.parser import HTMLParser
from urllib.parse import urlsplit

sys.dont_write_bytecode = True

HOSTS = {"code.claude.com", "platform.claude.com"}
# Full-text dumps of each docs site, with the line pattern that starts every page.
CORPORA = {
    "https://code.claude.com/docs/llms-full.txt":
        re.compile(r"^# .+\nSource: (?P<url>https://\S+)\n", re.M),
    "https://platform.claude.com/llms-full.txt":
        re.compile(r"^---\ntitle: .*\nurl: (?P<url>https://\S+)\n(?:.*\n)*?---\n", re.M),
}
# Per-language API reference pages repeat each other, and release notes and
# changelogs record history rather than current guidance.
SKIP = re.compile(r"/api/(python|typescript|go|java|ruby|csharp|php|cli|terraform|kotlin)(/|$)"
                  r"|/api/(beta|admin|compliance)(/|$)|/release-notes/|/changelog|/whats-new")


class FetchError(Exception):
    pass


def official(url):
    parts = urlsplit(url)
    return parts.scheme == "https" and parts.hostname in HOSTS


def fetch(url, cache):
    """GET an official URL and cache successful responses only."""
    if not official(url):
        raise FetchError(f"not an official docs URL: {url}")
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, hashlib.sha256(url.encode()).hexdigest()[:24])
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return f.read()
    r = subprocess.run(
        ["curl", "-sL", "--max-time", "180", "--retry", "2", "-A", "docs-check",
         "-w", "\n%{http_code} %{url_effective}", url],
        capture_output=True, text=True, errors="replace")
    body, _, tail = r.stdout.rpartition("\n")
    code, _, final = tail.partition(" ")
    if r.returncode != 0 or code != "200" or not official(final):
        raise FetchError(f"HTTP {code or '?'} for {url} (ended at {final or '?'})")
    tmp = f"{path}.{os.getpid()}"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(body)
    os.replace(tmp, path)
    return body


class _Text(HTMLParser):
    """Rendered text of an HTML page, with headings kept as markdown headings."""

    def __init__(self):
        super().__init__()
        self.out, self.ids, self.skip = [], set(), 0

    def handle_starttag(self, tag, attrs):
        anchor = dict(attrs).get("id")
        if anchor:
            self.ids.add(anchor)
        if tag in ("script", "style"):
            self.skip += 1
        elif re.fullmatch(r"h[1-6]", tag):
            self.out.append("\n" + "#" * int(tag[1]) + " ")
        elif tag in ("p", "li", "pre", "div", "br", "tr"):
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
        elif re.fullmatch(r"h[1-6]", tag):
            self.out.append("\n")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(data)


def page(url, cache):
    """Return (text, anchors) for a doc page given its human-readable URL."""
    base = url.split("#")[0].rstrip("/")
    if base.endswith(".md"):
        base = base[:-3]
    if urlsplit(base).path.startswith("/cookbook/"):  # no markdown variant
        parser = _Text()
        parser.feed(fetch(base, cache))
        return "".join(parser.out), parser.ids
    text = fetch(base + ".md", cache)
    return text, {slug for slug, _, _ in sections(text) if slug}


def slugify(heading):
    heading = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", heading)
    heading = re.sub(r"[`*]", "", heading.strip().lower())
    return re.sub(r"\s+", "-", re.sub(r"[^\w\s-]", "", heading))


def sections(text):
    """Split markdown into [(slug, heading, body)], ignoring '#' inside code fences."""
    result, seen = [], {}
    slug, heading, body, fenced = "", "", [], False
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced
        match = None if fenced else re.match(r"^#{1,6}\s+(.+)$", line)
        if match:
            result.append((slug, heading, "\n".join(body)))
            heading = match.group(1).strip()
            slug = slugify(heading)
            seen[slug] = seen.get(slug, 0) + 1
            if seen[slug] > 1:
                slug = f"{slug}-{seen[slug]}"
            body = []
        else:
            body.append(line)
    result.append((slug, heading, "\n".join(body)))
    return result


def normalize(s):
    """Compare quotes by their words, not by markdown syntax or quote style."""
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"[`*_>|\\]", "", s)
    s = s.replace("’", "'").replace("“", '"').replace("”", '"')
    return re.sub(r"\s+", " ", s).strip().lower()


def words(query):
    return [w for w in re.findall(r"[a-z0-9_\-]{3,}", query.lower())]


def excerpt(body, terms, width):
    flat = re.sub(r"\s+", " ", body).strip()
    low = flat.lower()
    hits = [low.find(t) for t in terms if t in low]
    start = max(0, min(hits) - width // 4) if hits else 0
    return flat[start:start + width]


def corpus(cache):
    """Yield (url, text) for every searchable docs page."""
    for source, start in CORPORA.items():
        try:
            dump = fetch(source, cache)
        except FetchError as e:
            print(f"warning: {e}", file=sys.stderr)
            continue
        marks = list(start.finditer(dump))
        if not marks:
            print(f"warning: no pages recognised in {source}", file=sys.stderr)
        for mark, following in zip(marks, marks[1:] + [None]):
            url = mark["url"]
            if official(url) and not SKIP.search(url):
                yield url, dump[mark.end():following.start() if following else len(dump)]


def search(query, cache, results=6):
    terms = words(query)
    if not terms:
        sys.exit("give at least one search term of 3+ characters")
    candidates, seen, total = [], dict.fromkeys(terms, 0), 0
    for url, text in corpus(cache):
        total += 1
        low = text.lower()
        present = [t for t in terms if t in low]
        for t in present:
            seen[t] += 1
        if present:
            candidates.append((url, text))
    # Rare terms say more about a section than words found on every page.
    weight = {t: math.log((total + 1) / (seen[t] + 1)) + 0.1 for t in terms}
    rough = sorted(candidates, key=lambda c: -sum(weight[t] for t in terms if t in c[1].lower()))
    found = []
    for url, text in rough[:150]:
        for slug, heading, body in sections(text):
            low = f"{heading} {body}".lower()
            hits = [t for t in terms if t in low]
            if not hits:
                continue
            # Favour sections where the terms are dense, not merely long ones.
            density = sum(weight[t] * min(3, low.count(t)) for t in hits) / math.log(len(low) + 200)
            score = sum(weight[t] for t in hits) * 2 + density * 3
            score += sum(weight[t] for t in hits if t in f"{heading} {url}".lower())
            found.append((score, url + (f"#{slug}" if slug else ""), body))
    if not found:
        print("no matches; try different terms")
    # At most two sections per page, so one page cannot fill the results.
    shown = {}
    for _, url, body in sorted(found, key=lambda x: -x[0]):
        base = url.split("#")[0]
        if shown.get(base, 0) < 2:
            shown[base] = shown.get(base, 0) + 1
            print(f"{url}\n  {excerpt(body, terms, 320)}\n")
            results -= 1
        if not results:
            break


def show(url, cache, grep=None, limit=3500):
    text, _ = page(url, cache)
    anchor = urlsplit(url).fragment
    parts = sections(text)
    if grep:
        terms = words(grep)
        hits = [p.strip() for p in re.split(r"\n\s*\n", text) if any(t in p.lower() for t in terms)]
        hits.sort(key=lambda p: -sum(t in p.lower() for t in terms))
        print("\n\n".join(hits)[:limit] or "no matching paragraph")
    elif anchor:
        body = [f"## {h}\n{b}" for s, h, b in parts if s == anchor]
        print(body[0][:limit] if body else f"no section #{anchor}")
    else:
        print("sections (use #anchor or --grep):")
        print("\n".join(f"  #{s}" for s, _, _ in parts if s)[:limit])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", required=True)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("search").add_argument("query")
    s = sub.add_parser("show")
    s.add_argument("url")
    s.add_argument("--grep")
    args = ap.parse_args()
    try:
        if args.cmd == "search":
            search(args.query, args.cache)
        else:
            show(args.url, args.cache, args.grep)
    except FetchError as e:
        sys.exit(str(e))


if __name__ == "__main__":
    main()
