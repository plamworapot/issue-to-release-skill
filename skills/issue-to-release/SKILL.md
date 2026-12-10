---
name: issue-to-release
description: Take a change from GitHub issue to release — issue, assign, UI decision picked on a web page, worktree, test-first build, live test with masked screenshots, PR, CI, squash-merge, batched release, clean up, record lessons. Use when fixing, building or shipping anything that merges to the default branch, or when asked to open an issue/PR, merge or cut a release. A repo's own ship doc wins where it differs.
---

# Ship a change

**issue → assign → UI decision (when needed) → worktree → test-first build → commit → live test →
PR → merge → release → clean up → record**. Each step ends on its **Done**
line; reach it before starting the next. Issue, commit-message, versioning/CI, branch and batch details:
[REFERENCE.md](REFERENCE.md). Screenshots, video and masking:
[SCREENSHOTS.md](SCREENSHOTS.md), with the helper [`shoot.mjs`](shoot.mjs).
A UI choice for the user: [DECIDE.md](DECIDE.md), with [`picker.html`](picker.html).

The repo is the source of truth for commands: read its `README`,
`CONTRIBUTING`, `AGENTS.md`/`CLAUDE.md`, CI workflow and script manifest
(`package.json`, `Makefile`, `pyproject.toml`, …) to find the real test,
lint, typecheck and build commands. Use those; never invent one.

`gh` ≥ 2.103 is needed for `--attach` (image uploads).

## 1. Issue

Search first: `gh issue list --state all --search "<words>"`. An open issue
that covers it gets a comment. Otherwise create one (REFERENCE.md › Issues):
title = the Conventional Commit subject the fix will carry; body = the
source quoted verbatim, the change, and `## Done when`. A bug carries a
**masked screenshot of the broken state** (`--attach`, SCREENSHOTS.md).

The issue is the record: decisions, scope changes and results go on it as
comments, so someone who missed the chat can follow it from the issue alone.

**Done:** one issue says what "fixed" looks like, with a screenshot when
something visible is broken.

## 2. Assign yourself

`gh issue edit <n> --add-assignee @me`. An issue assigned to someone else is
theirs: pick another or ask.

**Done:** the issue shows you as assignee.

**When the change needs a UI decision** (two or more reasonable looks, and
the issue doesn't settle which): before building, mock each option in the
**project's own design system** and let the user pick on a web page
(DECIDE.md). Record the pick on the issue as a decision comment.
**Done:** the user's pick (and any note) is read back from the page and on
the issue.

## 3. Worktree

Work in a worktree; the main checkout may hold someone's uncommitted work.
Use an **absolute, unique** path:

```bash
git fetch origin && git worktree add -b <type>/<name> /abs/path/.worktrees/<issue>-<name> origin/<default>
```

Copy any untracked env file the app needs; install dependencies fresh in the
worktree (no symlinked dependency folders). In a batch, branch from the
batch branch.

**Done:** a clean branch on the current base, dependencies installed.

## 4. Build, test-first

Write the failing test and watch it go **red for the right reason**, then
make it green. A test that passes before the change proves nothing. Then run
every gate the repo's CI runs (tests, lint, typecheck, build).

Read gate output, not its exit summary: a crashed test worker can drop a
file from the count and read as "skipped". Equal file counts, zero errors,
no unexplained skips.

**Done:** every CI gate passes on the final tree.

## 5. Commit

Message format (REFERENCE.md › Commit messages has examples):

- **Subject**: `<type>(<scope>): <visible result>` — Conventional Commit,
  imperative or plain statement, lower-case, no period, ≤ ~72 chars. The
  type decides the version bump (REFERENCE.md › Versioning).
- **Body**: plain prose wrapped at ~72: what was wrong, why (root cause),
  what the change does. Not a file list.
- **Footer**: `Closes #N` only when the issue is fully done and the PR
  targets the default branch; `BREAKING CHANGE: …` when it breaks a
  contract; any attribution trailers the session requires.

Stage **explicit paths**, chained with `&&` so a failed `add` stops the
commit: `git add a b && git commit -F msg.txt`. Compare
`git show --stat HEAD` with `git status`.

**Done:** the commit holds exactly the change, its message follows the
format, and it is pushed.

## 6. Live test, with screenshots and video

Run a real build locally and exercise each behaviour the issue names, then
shoot it with `shoot.mjs` (SCREENSHOTS.md):

- **before** (default branch) and **after** (your build), same pages and
  widths — desktop and phone when there is UI;
- the changed part **boxed in red** (`--highlight`);
- **video** (`--video`) for anything that moves or changes state: a
  dialog, a menu, a loading state, an animation;
- **masked**: emails, names, phone numbers, addresses, tokens, account and
  card numbers (`--mask`, `--mask-text`, `--mask-emails`). Masks are
  injected before load, so they hold in every video frame.

The write guard is on by default (every non-GET aborted): a live test
never moves real money or sends real messages.

**Look at every image and watch every video**: a frame showing a bug, an
unmasked private value, or a box around the wrong thing means it isn't done.

**Done:** each behaviour in the issue is seen working on a real build, with
a masked screenshot (and a video where it moves).

## 7. PR → merge

```bash
gh pr create --base <default> --title "<commit subject>" --body-file pr.md --attach after-1.png …
```

Body (`![alt](./after-1.png)` links, rewritten by `--attach`):
`Closes #N` (in a batch: `Part of #parent`), **How we fixed it** (what
broke, the root cause, what the change does), the live-test result with
screenshots, the gate numbers.

Wait for CI on the PR's **current head** commit, not the rollup (it lags a
force-push; a *cancelled* run after a push is not a failure). Then
`gh pr merge --squash` and confirm `git diff origin/<default> <tested commit>`
is empty.

Then comment on the **issue**: the PR, what was checked, and the same
screenshots and video (`gh issue comment <n> --body-file c.md --attach …`).
The merge closes it via `Closes #N`; a partly-done issue stays open with
what is left (REFERENCE.md › Closing words).

**Done:** squash-merged, the default branch equals the tested tree, and the
issue shows the result with its screenshots.

## 8. Release

Versions come from the commits, never by hand: release-please (setup in
REFERENCE.md › Versioning and CI) keeps a release PR open that bumps the
version and writes the changelog. No release tooling in the repo → ask the
user before adding it.

**Batch**: merge several PRs, then **one** release PR for the set. Before
merging it:

- compare its notes with `git log --no-merges <prev-tag>..origin/<default>`
  — release-please skips commits dated before the previous release; add
  missing lines to the PR body (the GitHub release is built from it);
- check its title's version matches the manifest on the release branch;
- run every gate on `origin/<default>` in a detached worktree: the release
  PR is opened with the bot token, so it runs no CI, and PRs each tested on
  their own base can break together.

To force a version (e.g. a minor bump while pre-1.0), push an empty commit
with a `Release-As: X.Y.Z` footer.

If merging the release deploys anywhere, **ask the user for an explicit yes
first, every time**. After merging, stop: post-deploy verification is out
of this skill's scope.

**Done:** the release PR is merged (with approval) or left ready, its notes
complete.

## 9. Clean up

Only **your own** things:

```bash
git worktree remove /abs/path/.worktrees/<issue>-<name>   # refuses on uncommitted work: look first
git branch -D <type>/<name>
git push origin --delete <type>/<name>                     # if the merge didn't
```

Stop servers you started **by port**
(`ss -lptnH 'sport = :<port>' | grep -oP 'pid=\K[0-9]+' | xargs -r kill`;
servers often rename their process, so `pkill` by name misses). Delete
screenshots, videos and body files once the issue and PR show each upload
(links rewritten to `github.com/user-attachments/…`).

**Done:** no worktree, server, screenshot or video of yours for this change
is left.

## 10. Record what you learned

A new team rule, workflow change, or trap that cost time goes into the
repo doc that owns it (a docs change unrelated to the PR gets its own
`docs:` PR), not only into chat or private notes.

**Done:** nothing the next person needs lives only in your head.
