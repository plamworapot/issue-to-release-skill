# Screenshots, video and masking

Reached from [SKILL.md](SKILL.md) steps 1, 6 and 7. Screenshots are the
proof a reviewer reads first; every visible change carries them on its **PR
and its issue**.

## Setup, once per repo

```bash
npm i -D playwright && npx playwright install chromium   # or playwright-core + chromium-headless-shell ffmpeg
```

`shoot.mjs` resolves Playwright from the current directory: run it from the
repo (or set `PLAYWRIGHT_MODULE=/abs/path/to/playwright`). `--video` needs
the ffmpeg Playwright installs.

## Shoot

```bash
SHOOT=~/.claude/skills/issue-to-release/shoot.mjs

# before: the default branch's build (or the deployed site)
node $SHOOT --base http://localhost:<port-a> --path /settings --prefix before --out shots --mask-emails

# after: your build, changed part boxed, private data masked
node $SHOOT --base http://localhost:<port-b> --path /settings --prefix after --out shots \
  --highlight "section[aria-label='Profile']" \
  --mask ".user-name" --mask-emails --mask-text "\\d{3}-\\d{3}-\\d{4}"

# something that moves: record it
node $SHOOT --base http://localhost:<port-b> --path /settings --prefix after --out shots \
  --widths 390 --video --click "button:has-text('Edit')" --mask-emails
```

Files: `shots/<prefix>-<page>-<width>.png` / `.webm`. Widths default to
1280, 768, 390, 320; below 1024 it runs as a phone (`isMobile`, touch), and
prints `⚠ page is N px wide` when the page scrolls sideways — a bug.

**Signed-in pages**: sign in by hand once and save the session, then reuse
it (keep the file out of git; it holds live cookies):

```bash
node $SHOOT --base … --path /login --headed --widths 1280 --save-storage .auth.json   # sign in, it saves on exit
node $SHOOT --base … --path /account --storage .auth.json --mask-emails …
```

**Write guard**: every non-GET request is aborted and logged (`🛡 blocked`).
Exempt only what the shot needs (`--allow "/oauth/token"`); `--allow-writes`
turns it off for a test environment where writes are harmless.

## Mask

Mask everything that identifies a person or account, even on a test
account, even in a private repo: screenshots get forwarded.

| Mask | How |
|---|---|
| emails | `--mask-emails` |
| a known element (name, avatar, address block) | `--mask "<selector>"` |
| a pattern anywhere (phone, card, order id) | `--mask-text "<regex>"` |
| an element found by locator | `--mask "text=…"` / `--mask "role=…"` |

Masks are a solid black box injected **before the page's own scripts** and
follow DOM changes, so they hold from the first video frame and cover text
that appears after a click. Selector masks are CSS, so they also cover
elements created later. Verify anyway: look at each still and scrub through
each video.

## What to shoot

- **Before and after**, same paths and widths.
- **The changed part boxed** in the after shots (`--highlight`, repeatable).
- **Video** for any motion or state you can't see in a still: opening,
  closing, loading, an animation. `--click` repeats for a journey; a failed
  click stops the run, so a shot can't claim a dialog opened when it didn't.
- **States** the change touches: empty, error, long content.
- **Bugs**: a masked shot of the broken state on the issue, before work
  starts.
- Images below the first screen can come out blank in `--full` shots (lazy
  loading); shoot that section's element after scrolling it into view.

## Post

`gh` ≥ 2.103. Reference each file relative to the body file, then attach it;
gh uploads and rewrites the links to `github.com/user-attachments/…`:

```bash
cat > c.md <<'MD'
| | Before | After |
|---|---|---|
| 1280 | ![](./before-settings-1280.png) | ![](./after-settings-1280.png) |
| 390  | ![](./before-settings-390.png)  | ![](./after-settings-390.png)  |

Video: ![](./after-settings-390.webm)
MD
gh pr comment <n> --body-file c.md \
  --attach before-settings-1280.png --attach after-settings-1280.png \
  --attach before-settings-390.png --attach after-settings-390.png \
  --attach after-settings-390.webm
```

Same flags on `gh pr create/edit` and `gh issue create/edit/comment`. Post
on the **PR** and on the **issue**. Upload only to issues and PRs, never to
a GitHub release (draft-release asset URLs rotate). Keep `shots/` in
`.gitignore`; delete local copies once GitHub shows each upload.

In zsh, a `--attach` list built in a variable expands with `${=flags}`.
