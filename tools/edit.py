"""Exact-text edits that keep a file's line endings.

Most files here are CRLF, some are LF, and a few are mixed (components/sidebar.html).
An editor or a careless script that rewrites the endings turns a 3-line change
into a 1,000-line diff. Use this from a small Python script:

    import sys; sys.path.insert(0, "tools")
    from edit import sub, append, tick

    sub("gaslight/scripts/chat.js", "const WINDOW = 150;", "const WINDOW = 300;")
    append(".claude/brain/log.md", "- 2026-11-16: what was learned.")
    tick("- [ ] R14 Token art", "- [x] R14 Token art (built 2026-11-16): one line on what and where.")

Write `old` and `new` with plain \\n line breaks. `sub` fails loudly unless
`old` is found exactly `count` times, so a wrong guess changes nothing.
Write the script as a file (not a shell heredoc): heredocs eat backslashes.
After any edit run `git diff --stat`: if a small edit shows hundreds of lines,
the endings moved; `git checkout -- <file>` and try again.
"""
import io


def _read(path):
    return io.open(path, encoding="utf-8", newline="").read()


def _write(path, text):
    io.open(path, "w", encoding="utf-8", newline="").write(text)


def _kind(raw):
    crlf, lf = raw.count("\r\n"), raw.count("\n")
    if crlf == 0:
        return "lf"
    return "crlf" if crlf == lf else "mixed"


def sub(path, old, new, count=1):
    """Replace `old` with `new`. It must occur exactly `count` times."""
    raw = _read(path)
    kind = _kind(raw)
    if kind == "crlf":
        text = raw.replace("\r\n", "\n")
        assert text.count(old) == count, (path, old[:70], text.count(old))
        return _write(path, text.replace(old, new).replace("\n", "\r\n"))
    if kind == "lf":
        assert raw.count(old) == count, (path, old[:70], raw.count(old))
        return _write(path, raw.replace(old, new))
    # Mixed: match the text as it is on disk, either way round, and touch nothing else.
    for o, n in ((old, new), (old.replace("\n", "\r\n"), new.replace("\n", "\r\n"))):
        if raw.count(o) == count:
            return _write(path, raw.replace(o, n))
    raise AssertionError((path, "mixed line endings and no exact match", old[:70]))


def append(path, text):
    """Add `text` as new line(s) at the end of the file."""
    raw = _read(path)
    nl = "\r\n" if _kind(raw) == "crlf" else "\n"
    body = raw.rstrip("\r\n") + nl + text.replace("\r\n", "\n").rstrip("\n").replace("\n", nl) + nl
    _write(path, body)


def tick(start, line, path="ROADMAP.md"):
    """Replace the one line that starts with `start` (a roadmap item) with `line`."""
    assert "—" not in line, "no em dashes in docs"
    raw = _read(path)
    nl = "\r\n" if _kind(raw) == "crlf" else "\n"
    lines = raw.split(nl)
    hit = [i for i, l in enumerate(lines) if l.startswith(start)]
    assert len(hit) == 1, (start, hit)
    lines[hit[0]] = line
    _write(path, nl.join(lines))


if __name__ == "__main__":
    print(__doc__)
