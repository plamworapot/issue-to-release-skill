# Working on this repo

This repo is one agent skill, `issue-to-release`, in `skills/issue-to-release/`.
It teaches an agent to ship a change through GitHub: issue → assign →
UI decision (when needed) → worktree → test-first build → commit → live test
with screenshots → PR → CI → merge → release → clean up → record lessons.

## Layout

| File | What it holds |
|---|---|
| `skills/issue-to-release/SKILL.md` | the steps, each ending on a **Done** line — the only file always loaded |
| `skills/issue-to-release/REFERENCE.md` | issue and commit formats, versioning + CI (release-please), branches, batches, closing words |
| `skills/issue-to-release/SCREENSHOTS.md` | screenshots, video, masking, posting with `gh --attach` |
| `skills/issue-to-release/shoot.mjs` | the screenshot/video helper (Playwright) |
| `skills/issue-to-release/DECIDE.md` | UI decisions: mock options, let the user pick on a page |
| `skills/issue-to-release/picker.html` | the picker page template (an Artifact) |

## Rules for edits

- **Generic only.** No company, product, repo, org, host or person names; no
  real URLs other than public tools (GitHub, Google Fonts). Placeholders:
  `<owner>/<repo>`, `<default>`, `<port>`. Samples use invented data.
- **No framework.** The skill reads each repo's own scripts and CI for its
  commands; never name a test runner, bundler or framework as a requirement.
- **Scope stops at merge/release.** Post-deploy verification is out of scope;
  a deploy always needs the user's explicit yes.
- **SKILL.md stays short**: steps and their Done lines. Detail goes into the
  reference file that owns it, linked from the step. One fact, one home.
- Write positively (what to do), with a checkable **Done** line per step.
- Commits: Conventional Commits (`feat:`, `fix:`, `docs:` …), a body that
  says what changed and why.

## Checking a change

- `shoot.mjs`: run it against a local page with `--highlight`, `--mask-emails`,
  `--click` and `--video`, then **look at the PNG and a few video frames**
  (`ffmpeg -ss 1 -i x.webm -frames:v 1 f.png`) — a mask that only looks right
  in code has failed before (black text on transparent stayed readable).
- `picker.html`: the JSON in `<script id="decision">` must parse and the
  inline script must compile:
  `node -e "const s=require('fs').readFileSync('skills/issue-to-release/picker.html','utf8');JSON.parse(s.match(/id=\"decision\">\n([\s\S]*?)\n<\/script>/)[1]);new Function(s.split('<script>\n')[1].split('</script>')[0])"`.
  A real check is publishing it and picking once (DECIDE.md).
