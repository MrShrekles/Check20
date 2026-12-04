"""Auto-commit: nothing sits uncommitted for long, and nobody is left unaware.

Asked by the user 2026-12-01, after a month of Forge work sat uncommitted
because nobody saw it. Run by Claude Code hooks (.claude/settings.json): at the
start of every session, and at the end of every turn.

For this repo and shek-forge (its own repo), it commits every changed or new
file that nobody has touched for SETTLE_MIN minutes (default 120). Fresher
files are left alone: they may be another session's work in progress, and that
session commits them itself when its job is done. It never pushes.

Left alone, and reported instead: deleted files (no way to tell how old a
deletion is), anything that looks like a secret, files over 50 MB, and every
repo in the middle of a merge, rebase or cherry-pick, or with git's index
locked by something else.

Output, for the hook: at session start a note for Claude (what was committed,
what is still uncommitted) and a line for the user; at the end of a turn only
a line for the user, and only when it committed something.

  python tools/autocommit.py            # as the hooks run it (reads the event from stdin)
  python tools/autocommit.py --dry-run  # say what it would do, commit nothing
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPOS = [("main", ROOT), ("shek-forge", os.path.join(ROOT, "shek-forge"))]
SETTLE_MIN = int(os.environ.get("AUTOCOMMIT_SETTLE_MIN", "120"))
MAX_BYTES = 50 * 1024 * 1024
SECRET = re.compile(r"(^\.env|credential|secret|settings\.local\.json$|service-?account|id_rsa|\.(pem|key|p12|pfx)$)", re.I)


def git(repo, *args, check=True, paths=None):
    """Run git. `paths`, when given, go in on stdin (--pathspec-from-file), taken
    literally: no command-line length limit, and a [ or * in a name is a name."""
    env = dict(os.environ, GIT_LITERAL_PATHSPECS="1")
    data = None
    if paths is not None:
        args = (*args, "--pathspec-from-file=-", "--pathspec-file-nul")
        data = "\0".join(paths).encode("utf-8")
    r = subprocess.run(["git", "-C", repo, *args], capture_output=True, input=data, env=env)
    if check and r.returncode != 0:
        raise RuntimeError(r.stderr.decode("utf-8", "replace").strip() or f"git {args[0]} failed")
    return r.stdout


def busy(repo):
    """Mid-merge, mid-rebase, or git's index held by another process."""
    gd = os.path.join(repo, git(repo, "rev-parse", "--git-dir").decode().strip())
    for name in ("MERGE_HEAD", "REBASE_HEAD", "CHERRY_PICK_HEAD", "rebase-merge", "rebase-apply", "index.lock"):
        if os.path.exists(os.path.join(gd, name)):
            return name
    return ""


def changes(repo):
    """[(status, path)] from git status, one entry per file, renames by their new name."""
    raw = git(repo, "status", "--porcelain=v1", "-z", "--untracked-files=all").decode("utf-8", "replace")
    parts, out, i = raw.split("\0"), [], 0
    while i < len(parts):
        e = parts[i]
        i += 1
        if len(e) < 4:
            continue
        xy, path = e[:2], e[3:]
        if xy[0] in "RC":
            i += 1  # the old name follows; the new one is what is committed
        out.append((xy, path))
    return out


def age(full, now):
    """Seconds since the file last changed or came to be here. A move or a copy
    keeps the old modified time, so the creation time (Windows) or the change
    time (elsewhere) counts too."""
    st = os.stat(full)
    born = getattr(st, "st_birthtime", None)
    if born is None:
        born = st.st_ctime
    return now - max(st.st_mtime, born)


def moved_from(repo, deleted):
    """{(size, blob id): old path} for files deleted from the working tree, so a
    new file with the same content reads as a move in progress, not as new."""
    if not deleted:
        return {}
    want, out = set(deleted), {}
    for line in git(repo, "ls-tree", "-r", "-l", "-z", "HEAD").decode("utf-8", "replace").split("\0"):
        meta, _, path = line.partition("\t")
        bits = meta.split()
        if path in want and len(bits) == 4 and bits[3].isdigit():
            out[(int(bits[3]), bits[2])] = path
    return out


def blob_id(full, size):
    with open(full, "rb") as f:
        return hashlib.sha1(b"blob %d\0" % size + f.read()).hexdigest()


def sort(repo, now):
    settled, fresh, held, untracked = [], [], [], set()
    entries = changes(repo)
    deleted = {p for xy, p in entries if "D" in xy or not os.path.exists(os.path.join(repo, p))}
    olds = moved_from(repo, deleted)
    sizes = {size for size, _ in olds}
    for xy, path in entries:
        full = os.path.join(repo, path)
        if path.replace("\\", "/").endswith(".claude/settings.local.json"):
            continue  # this machine's own permission list: never committed, not worth a word
        if path in deleted:
            held.append((path, "deleted"))
        elif xy[0] in "RC":
            held.append((path, "renamed or copied with git, waiting for that session"))
        elif SECRET.search(os.path.basename(path)):
            held.append((path, "looks like a secret"))
        elif os.path.isfile(full) and os.path.getsize(full) > MAX_BYTES:
            held.append((path, "over 50 MB"))
        elif age(full, now) < SETTLE_MIN * 60:
            fresh.append(path)
        else:
            size = os.path.getsize(full) if os.path.isfile(full) else -1
            old = olds.get((size, blob_id(full, size))) if xy == "??" and size in sizes else None
            if old:
                held.append((path, f"looks moved from {old}, waiting with it"))
                continue
            settled.append(path)
            if xy == "??":
                untracked.add(path)
    return settled, fresh, held, untracked


def commit(repo, paths, untracked):
    if untracked:
        git(repo, "add", paths=sorted(untracked))
    hours = SETTLE_MIN / 60
    listing = "\n".join(f"- {p}" for p in paths[:40]) + (f"\n- and {len(paths) - 40} more" if len(paths) > 40 else "")
    msg = (f"Auto-commit: {len(paths)} file{'s' if len(paths) != 1 else ''} left uncommitted for over "
           f"{hours:g} hour{'s' if hours != 1 else ''}\n\n{listing}\n\n"
           "Committed by tools/autocommit.py (a Claude Code hook), unreviewed. Never pushed.")
    try:
        git(repo, "commit", "-q", "-m", msg, "--only", paths=paths)
    except Exception:
        if untracked:
            git(repo, "reset", "-q", check=False, paths=sorted(untracked))
        raise
    return git(repo, "rev-parse", "--short", "HEAD").decode().strip()


def main():
    dry = "--dry-run" in sys.argv
    try:
        event = json.loads(sys.stdin.read() or "{}").get("hook_event_name", "") if not sys.stdin.isatty() else ""
    except Exception:
        event = ""
    now = time.time()
    done, waiting, notes = [], [], []

    # One run at a time: two sessions ending a turn together would race for git's index.
    lock = os.path.join(ROOT, ".git", "autocommit.lock")
    try:
        if os.path.exists(lock) and now - os.path.getmtime(lock) > 300:
            os.remove(lock)  # left by a run that died
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        os.close(fd)
    except OSError:
        return
    try:
        run(dry, event, now, done, waiting, notes)
    finally:
        try:
            os.remove(lock)
        except OSError:
            pass


def run(dry, event, now, done, waiting, notes):

    for name, repo in REPOS:
        if not os.path.isdir(os.path.join(repo, ".git")):
            continue
        try:
            why = busy(repo)
            if why:
                notes.append(f"{name}: skipped, git is busy ({why})")
                continue
            settled, fresh, held, untracked = sort(repo, now)
            if settled and not dry:
                done.append(f"{name}: committed {len(settled)} settled file(s) as {commit(repo, settled, untracked)}")
            elif settled:
                done.append(f"{name}: would commit {len(settled)}: " + ", ".join(settled[:8]))
            if fresh:
                waiting.append(f"{name}: {len(fresh)} file(s) changed in the last {SETTLE_MIN} min: " + ", ".join(fresh[:8])
                               + (" ..." if len(fresh) > 8 else ""))
            for path, why in held[:10]:
                notes.append(f"{name}: left {path} ({why})")
        except Exception as err:  # a hook must never break the session
            notes.append(f"{name}: auto-commit failed: {err}")

    lines = done + waiting + notes
    if not event:  # run by hand
        print("\n".join(lines) or "Nothing uncommitted.")
    elif event == "SessionStart":
        out = {}
        if lines:
            out["hookSpecificOutput"] = {"hookEventName": "SessionStart", "additionalContext":
                "Auto-commit report (tools/autocommit.py):\n" + "\n".join(lines) +
                "\nTell the user briefly about anything still uncommitted or left alone. Files changed in the last "
                "two hours may be another session's work in progress: do not commit those yourself."}
        if done or notes:
            out["systemMessage"] = "Auto-commit: " + "; ".join(done + notes)
        if out:
            print(json.dumps(out))
    else:  # the end of a turn: speak only when something was committed or went wrong
        said = done + [n for n in notes if "failed" in n]
        if said:
            print(json.dumps({"systemMessage": "Auto-commit: " + "; ".join(said)}))


if __name__ == "__main__":
    main()
