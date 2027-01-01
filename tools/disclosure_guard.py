#!/usr/bin/env python3
"""Fail a pull request that would publish internal identifiers.

Checks the PR title, head branch name, commit emails, commit subjects and the
diff. The log never prints an email address, and never echoes matched text.
"""

import argparse
import os
import re
import subprocess
import sys

# Internal tracker key followed by a number, with or without a separator.
TRACKER = re.compile(r"(?<![a-z])morp[-_]?[0-9]+", re.IGNORECASE)
BOT_EMAIL = re.compile(r"^[0-9]+\+[^@\s]+\[bot\]@users\.noreply\.github\.com$", re.IGNORECASE)
POLICIES = ("other-bots", "agent-branches")
LEVELS = ("allow", "warn", "fail")


def parse_allowlist(text):
    emails, policy = set(), dict.fromkeys(POLICIES, "warn")
    for number, line in enumerate(text.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, sep, value = line.partition(":")
        if sep and key in POLICIES and value.strip() in LEVELS:
            policy[key] = value.strip()
        elif "@" in line and not sep and " " not in line:
            emails.add(line.lower())
        else:
            # Do not echo the line: it may hold an address.
            raise ValueError(f"allowlist line {number} is not an email or a policy")
    return emails, policy


def redact(path):
    clean = TRACKER.sub("<tracker-id>", path)
    return "".join(c if c.isprintable() else "?" for c in clean)


def check(title, branch, commits, added_paths, added_lines, allowlist):
    """Return (failures, warnings).

    commits: (sha, author_email, committer_email, subject) tuples.
    added_lines: (path, line_number, text) tuples.
    """
    emails, policy = allowlist
    failures, warnings = [], []

    def report(level, message):
        if level == "fail":
            failures.append(message)
        elif level == "warn" and message not in warnings:
            warnings.append(message)

    if TRACKER.search(title):
        report("fail", "PR title contains a tracker ID")
    if TRACKER.search(branch):
        report("fail", "head branch name contains a tracker ID")
    if branch.lower().startswith("agent/"):
        report(policy["agent-branches"], "head branch name starts with agent/")

    for sha, author, committer, subject in commits:
        short = sha[:10]
        for role, email in (("author", author), ("committer", committer)):
            if email.lower() in emails:
                continue
            if BOT_EMAIL.match(email):
                report(policy["other-bots"],
                       f"commit {short}: {role} is a bot identity that is not on the allowlist")
            else:
                report("fail", f"commit {short}: {role} email is not on the allowlist")
        if TRACKER.search(subject):
            report("fail", f"commit {short}: subject contains a tracker ID")

    for path in added_paths:
        parts = path.lower().split("/")
        if TRACKER.search(path):
            report("fail", f"added path contains a tracker ID: {redact(path)}")
        if "__pycache__" in parts:
            report("fail", f"added __pycache__ path: {redact(path)}")
        # A directory named trial, or a page file that builds to /trial/.
        if "trial" in parts[:-1] or re.fullmatch(r"trial\.(astro|html|md|mdx)", parts[-1]):
            report("fail", f"added /trial/ route: {redact(path)}")

    for path, number, text in added_lines:
        if TRACKER.search(text):
            report("fail", f"added line contains a tracker ID: {redact(path)}:{number}")

    return failures, warnings


def git(*args):
    command = ["git", "-c", "core.quotePath=false", *args]
    return subprocess.run(command, check=True, capture_output=True).stdout.decode("utf-8", "replace")


def read_pr(base, head):
    log = git("log", "--no-mailmap", "-z", "--format=%H%x1f%ae%x1f%ce%x1f%s", f"{base}..{head}")
    commits = [tuple(record.split("\x1f", 3)) for record in log.split("\0") if record]

    span = f"{base}...{head}"
    names = git("diff", "--no-renames", "--diff-filter=A", "--name-only", "-z", span)
    added_paths = [name for name in names.split("\0") if name]

    added_lines = []
    changed = git("diff", "--no-renames", "--diff-filter=AM", "--name-only", "-z", span)
    for path in filter(None, changed.split("\0")):
        patch = git("diff", "--no-renames", "--no-ext-diff", "--no-textconv", "--no-color",
                    "-U0", span, "--", f":(literal){path}")
        number = None
        for line in patch.split("\n"):
            hunk = re.match(r"@@ -\S+ \+([0-9]+)", line)
            if hunk:
                number = int(hunk.group(1))
            elif number is not None and line.startswith("+"):
                added_lines.append((path, number, line[1:]))
                number += 1
    return commits, added_paths, added_lines


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", required=True)
    parser.add_argument("--allowlist", required=True)
    args = parser.parse_args(argv)

    with open(args.allowlist, encoding="utf-8") as handle:
        allowlist = parse_allowlist(handle.read())
    # The title and branch come from the environment so they are never run as shell.
    failures, warnings = check(os.environ["PR_TITLE"], os.environ["PR_BRANCH"],
                               *read_pr(args.base, args.head), allowlist)

    for message in warnings:
        print(f"::warning::{message}")
    for message in failures:
        print(f"::error::{message}")
    print(f"disclosure guard: {len(failures)} failure(s), {len(warnings)} warning(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
