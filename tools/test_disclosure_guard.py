"""Synthetic inputs only. Tracker IDs are assembled so no file holds one."""

import contextlib
import io
import os
import pathlib
import subprocess
import tempfile
import unittest
from unittest import mock

import disclosure_guard as guard

ID = "MO" + "RP-1"
COMPANY = "noreply@github.com"
COMPANY_BOT = "361389155+morphonerva-bot[bot]@users.noreply.github.com"
OTHER_BOT = "1+example-bot[bot]@users.noreply.github.com"
OUTSIDER = "someone@example.com"
ALLOWLIST_FILE = pathlib.Path(__file__).resolve().parent.parent / ".github" / "disclosure-allowlist.txt"
ALLOWLIST = guard.parse_allowlist(ALLOWLIST_FILE.read_text(encoding="utf-8"))


def run(title="Tidy the page", branch="ci/tidy", author=COMPANY, committer=COMPANY,
        subject="Tidy the page", paths=(), lines=(), allowlist=ALLOWLIST):
    commits = [("0" * 40, author, committer, subject)]
    return guard.check(title, branch, commits, list(paths), list(lines), allowlist)


class Failures(unittest.TestCase):
    def assertFails(self, expected, **inputs):
        failures, _ = run(**inputs)
        self.assertEqual(len(failures), 1, failures)
        self.assertIn(expected, failures[0])
        return failures[0]

    def test_clean_pr_passes(self):
        self.assertEqual(run(), ([], []))
        self.assertEqual(run(author=COMPANY_BOT, committer=COMPANY), ([], []))

    def test_title(self):
        for spelling in (ID, ID.lower(), ID.replace("-", ""), ID.replace("-", "_")):
            self.assertFails("PR title", title=f"fix: thing ({spelling})")

    def test_branch(self):
        self.assertFails("branch name", branch=f"owner/{ID}-thing")

    def test_author_and_committer_email(self):
        for role in ("author", "committer"):
            message = self.assertFails(f"{role} email", **{role: OUTSIDER})
            self.assertNotIn("@", message)

    def test_subject(self):
        self.assertFails("subject", subject=f"docs: note ({ID})")

    def test_added_line(self):
        self.assertFails("notes.md:7", lines=[("notes.md", 7, f"see {ID}")])

    def test_added_path(self):
        message = self.assertFails("added path", paths=[f"docs/{ID}.md"])
        self.assertNotIn(ID, message)

    def test_trial_route(self):
        for path in ("trial/index.html", "public/trial/a.png", "src/pages/trial.astro"):
            self.assertFails("/trial/ route", paths=[path])

    def test_pycache(self):
        self.assertFails("__pycache__", paths=["tools/__pycache__/a.pyc"])

    def test_similar_words_pass(self):
        self.assertEqual(run(title="morphology 2", paths=["docs/trial-notes.md"]), ([], []))


class Warnings(unittest.TestCase):
    def test_other_bot_and_agent_branch_warn(self):
        failures, warnings = run(branch="agent/example/0000", author=OTHER_BOT)
        self.assertEqual(failures, [])
        self.assertEqual(len(warnings), 2)

    def test_policy_lines_change_the_outcome(self):
        strict = guard.parse_allowlist(f"{COMPANY}\nother-bots: fail\nagent-branches: fail\n")
        failures, _ = run(branch="agent/example/0000", author=OTHER_BOT, allowlist=strict)
        self.assertEqual(len(failures), 2)

    def test_allowlist_holds_only_company_identities(self):
        self.assertEqual(ALLOWLIST[0], {COMPANY, COMPANY_BOT})

    def test_bad_allowlist_line_is_not_echoed(self):
        with self.assertRaises(ValueError) as caught:
            guard.parse_allowlist(f"Some One <{OUTSIDER}>")
        self.assertNotIn(OUTSIDER, str(caught.exception))


class GitEndToEnd(unittest.TestCase):
    """Runs the command line against a throwaway local repository."""

    def test_offending_pr_fails_without_printing_addresses_or_ids(self):
        with tempfile.TemporaryDirectory() as repo:
            env = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}

            def git(*args, email=COMPANY):
                identity = {"GIT_AUTHOR_NAME": "t", "GIT_COMMITTER_NAME": "t",
                            "GIT_AUTHOR_EMAIL": email, "GIT_COMMITTER_EMAIL": email}
                return subprocess.run(["git", *args], cwd=repo, env={**env, **identity},
                                      check=True, capture_output=True, text=True).stdout.strip()

            def write(path, text):
                target = pathlib.Path(repo, path)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(text, encoding="utf-8")

            git("init", "-q")
            write("page.md", f"old line {ID}\n")
            git("add", "-A")
            git("commit", "-qm", "base")
            base = git("rev-parse", "HEAD")
            write("page.md", f"old line {ID}\n++ new {ID}\n")
            write("trial/index.html", "x\n")
            git("add", "-A")
            git("commit", "-qm", f"add {ID}", email=OUTSIDER)

            output = io.StringIO()
            previous = os.getcwd()
            os.chdir(repo)
            try:
                with mock.patch.dict(os.environ, {"PR_TITLE": "ok", "PR_BRANCH": "ci/ok"}), \
                        contextlib.redirect_stdout(output):
                    status = guard.main(["--base", base, "--head", "HEAD",
                                         "--allowlist", str(ALLOWLIST_FILE)])
            finally:
                os.chdir(previous)

        log = output.getvalue()
        self.assertEqual(status, 1, log)
        self.assertIn("page.md:2", log)
        self.assertNotIn("page.md:1", log)  # unchanged lines are not "added"
        self.assertIn("author email", log)
        self.assertIn("subject contains", log)
        self.assertIn("/trial/ route", log)
        self.assertNotIn(OUTSIDER, log)
        self.assertNotIn(ID, log)


if __name__ == "__main__":
    unittest.main()
