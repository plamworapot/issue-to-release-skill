# issue-to-release reference

Reached from [SKILL.md](SKILL.md) for issue writing, batches and branch rules.

## Issues

**Title**: the Conventional Commit subject the fix will carry, naming the
visible result, not the code: `fix(search): results list shows every page`.
It becomes the PR title and the changelog line.

**Body**, by kind:

- **Requested change**: the source verbatim first (`Requester, YYYY-MM-DD: "…"`,
  original language kept); `## Change`: where, then each change as
  before → after with exact on-screen words (a table for values); an
  ambiguous ask gets one `Reading: …` line with your interpretation;
  `## Done when`: the tests and screenshots that prove it.
- **Bug**: `## What's broken` (where seen, version/commit, steps, actual vs
  expected, a screenshot); `## Likely cause` only with evidence;
  `## Done when`.

Long checks go in as a `- [ ]` checklist. Decisions made later are recorded
on the issue as `**Decision (name, date):** …` comments, and update `## Change`.

```bash
gh issue create --title "fix(scope): …" --body-file issue.md --label bug --assignee @me --attach before.png
```

## Branches

| Work | Branch | Merged how |
|---|---|---|
| single change | `<type>/<name>` off default | PR → default, **squash** |
| batch (a day of feedback, an audit) | `feedback/<date>`, `audit/<name>`; later parts `-p2`, `-p3` | each fix: PR → batch branch, **squash**; batch: PR → default, **merge commit** |

Two integration branches at once conflict: merge the default branch into the
second as soon as the first ships.

**Stacked PRs**: merge in order; rebase each layer with
`git rebase --onto origin/<default> <old base tip>`. Merge without
`--delete-branch` (deleting a base closes the PR stacked on it), retarget,
then delete.

## Batches: draft first

1. Parent issue, every item a GitHub sub-issue:
   `gh api -X POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<issue .id>`
   (the numeric `.id`, not the number).
2. Batch branch from default, pushed at once.
3. Draft PR batch → default immediately (`gh pr create --draft`), body a
   checklist of the sub-issues.
4. Each issue: branch from the batch branch, PR into it, run every gate
   locally (CI usually only runs for PRs into default), squash-merge, tick it.
5. Mark the draft ready (CI runs once), merge with a **merge commit**, one
   release.

## Closing words

- Sub-PRs into a batch say `Part of #N`, never `Closes`/`Fixes`.
- Two traps close an issue early: `Refs #N` in a commit (release-please may
  turn it into "closes"), and any close/fix/resolve word near a number
  (`doesn't close #12` closes it). Keep issue numbers out of partial work.
- Partly done → close it and open a new issue with only the leftovers,
  mentioning the old number without a closing word.

## Commit messages

```
fix(upload): a slow upload is not a failure — re-check before showing an error

Every request gave up at 12 s, but the server allows uploads up to
30 s, so a file that was saved could still show "upload failed". Uploads
now wait 45 s; one that ends without an answer re-reads the file list
before showing the retry message. It never sends twice.

Closes #42
```

- Subject = issue title = PR title = changelog line. Name what the user
  sees (`fix(search): results list shows every page`), not the code
  (`fix: change slice in ResultsTable`).
- Scope = the area (`auth`, `search`, `settings`, `ci`, `deps`).
- One logical change per commit; a squash merge makes the PR title the
  final subject, with `(#PR)` appended by GitHub.
- Breaking: `feat(api)!: …` or a `BREAKING CHANGE:` footer.

## Versioning and CI

**Type → bump** (semver; with the pre-1.0 flags below, one step lower):

| Type | Changelog section | Bump |
|---|---|---|
| `feat` | Features | minor |
| `fix`, `perf` | Bug Fixes / Performance | patch |
| `refactor`, `docs`, `chore`, `ci` | listed only if configured | patch (when listed) |
| `test`, `style`, `build` | hidden | none |
| `!` / `BREAKING CHANGE` | — | major |

**release-please setup** (three files):

`release-please-config.json`
```json
{
  "packages": {
    ".": {
      "release-type": "node",
      "changelog-path": "CHANGELOG.md",
      "bump-minor-pre-major": true,
      "bump-patch-for-minor-pre-major": true
    }
  },
  "changelog-sections": [
    { "type": "feat", "section": "Features" },
    { "type": "fix", "section": "Bug Fixes" },
    { "type": "perf", "section": "Performance Improvements" },
    { "type": "refactor", "section": "Code Refactoring" },
    { "type": "docs", "section": "Documentation" },
    { "type": "chore", "section": "Miscellaneous" },
    { "type": "ci", "section": "Continuous Integration" }
  ]
}
```
(`release-type`: `node`, `python`, `go`, `simple`, … to match the repo.)

`.release-please-manifest.json`: `{ ".": "0.1.0" }`

`.github/workflows/release-please.yml`
```yaml
name: release-please
on:
  push:
    branches: [main]
permissions:
  contents: write
  pull-requests: write
jobs:
  release-please:
    runs-on: ubuntu-latest
    outputs:
      release_created: ${{ steps.release.outputs.release_created }}
      sha: ${{ steps.release.outputs.sha }}
    steps:
      - uses: googleapis/release-please-action@v4
        id: release
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
          config-file: release-please-config.json
          manifest-file: .release-please-manifest.json
  # deploy job here: needs: release-please,
  # if: needs.release-please.outputs.release_created == 'true'
  # (call it from this workflow — events made with GITHUB_TOKEN never
  # trigger other workflows)
```

**CI** (`.github/workflows/ci.yml`), the shape that keeps cost down:

- Trigger on `pull_request` into the default branch, types `opened,
  synchronize, reopened, ready_for_review`; skip drafts with
  `if: github.event.pull_request.draft != true`. Batch sub-PRs get no CI,
  so they pass the gates locally.
- `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`
  — a newer push cancels the old run (a *cancelled* check is not a failure).
- Parallel jobs: tests (shard them when slow) ‖ lint + typecheck + build.
- Read results by the head commit:
  `gh api repos/<o>/<r>/commits/<sha>/check-runs`, not the PR rollup.
