# issue-to-release

An agent skill that ships a change through GitHub end to end:

**issue → assign → UI decision (when needed) → worktree → test-first build →
commit → live test with screenshots → PR → CI → squash-merge → batched
release → clean up → record lessons**

- **Framework-agnostic**: it reads each repo's own scripts and CI for the
  real test / lint / typecheck / build commands.
- **Conventional Commits + release-please**: commit format, type → version
  bump, ready-to-copy release and CI workflows.
- **Screenshots and video with masking**: `shoot.mjs` shoots before/after at
  desktop and phone widths, boxes the change in red, and blacks out emails,
  names and numbers in every frame. Non-GET requests are blocked by default.
- **UI decisions on a web page**: options are mocked in the project's own
  design system and published as a picker; the pick comes back to the agent
  without copy-paste (Claude Artifacts).
- Stops at the release: post-deploy checks are out of scope, and any deploy
  waits for an explicit yes.

## Install

### Claude Code

For yourself, in every project:

```bash
git clone https://github.com/plamworapot/issue-to-release-skill.git ~/issue-to-release-skill
mkdir -p ~/.claude/skills
ln -s ~/issue-to-release-skill/skills/issue-to-release ~/.claude/skills/issue-to-release
```

For one project, shared with the team (committed):

```bash
mkdir -p .claude/skills
cp -r ~/issue-to-release-skill/skills/issue-to-release .claude/skills/
git add .claude/skills/issue-to-release
```

Start a new session; the skill loads when you ship, fix or build something,
or ask to open an issue / PR, merge or release. You can also ask for it by
name ("use issue-to-release").

### Codex and other agents

Agents that read `.agents/skills/` (or any skills folder):

```bash
mkdir -p .agents/skills
cp -r ~/issue-to-release-skill/skills/issue-to-release .agents/skills/
```

No skills support? Point your `AGENTS.md` at it:
`When shipping a change, follow .agents/skills/issue-to-release/SKILL.md.`

### Update / remove

```bash
git -C ~/issue-to-release-skill pull        # symlink installs update in place
rm ~/.claude/skills/issue-to-release        # remove (the symlink only)
```

## Requirements

| Tool | Why |
|---|---|
| `git`, `gh` **≥ 2.103** | worktrees, issues, PRs; `--attach` uploads screenshots |
| Node ≥ 18 + `playwright` (or `playwright-core`) in the project | `shoot.mjs`: `npm i -D playwright && npx playwright install chromium` |
| `ffmpeg` | video (`--video`); Playwright can install it |
| Claude with Artifacts (claude.ai account) | optional: the UI-decision picker |

## Files

| File | |
|---|---|
| [`SKILL.md`](skills/issue-to-release/SKILL.md) | the steps |
| [`REFERENCE.md`](skills/issue-to-release/REFERENCE.md) | issues, commit messages, versioning + CI, branches, batches |
| [`SCREENSHOTS.md`](skills/issue-to-release/SCREENSHOTS.md) + [`shoot.mjs`](skills/issue-to-release/shoot.mjs) | screenshots, video, masking |
| [`DECIDE.md`](skills/issue-to-release/DECIDE.md) + [`picker.html`](skills/issue-to-release/picker.html) | pick a UI option on a web page |

Working on this repo: [AGENTS.md](AGENTS.md).

## License

MIT
