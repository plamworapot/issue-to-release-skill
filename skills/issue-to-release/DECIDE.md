# UI decisions: let the user pick on a page

Reached from [SKILL.md](SKILL.md) when a change has two or more reasonable
looks. The user picks on a web page; the pick comes back to you without them
copying anything. Uses Claude Artifacts (the `Artifact` and `ArtifactData`
tools); without them, fall back to screenshots of each option and ask.

## 1. Mock in the project's design system

The options must look like the product, or the user picks between styles
that will never ship. Before writing any mock:

- Find the system: design tokens (CSS custom properties, a Tailwind
  `@theme` / config, `tokens.json`), the font, shared UI components and
  their classes, and an existing page that shows the area being changed.
- Put the shared part in the picker's `theme`: `fontHref` (a Google Fonts
  URL, the only font host allowed) and `css` — the project's tokens as
  custom properties on `:host`, the font stack, and the component classes
  the mocks reuse (button, chip, card).
- Each option's `css` uses those tokens only (`var(--brand)`), never a
  colour or size the project doesn't have. Copy the project's real copy
  style and language.
- Mock data is realistic for the product but invented: never a real
  person's name, email, order or account.
- Options differ in the one thing being decided; everything else matches.
  2–4 options, each with a one-line `summary` of the trade-off.

## 2. Publish the picker

Copy [`picker.html`](picker.html) to your scratchpad as
`<decision-id>.html`, replace the JSON in `<script id="decision">` (`id`,
`question`, `context`, `theme`, `options[]` of `{id, label, summary, css,
html}`; write each `<` inside the JSON as `\u003c`), check it parses, then
publish:

```
Artifact publish  file_path=<scratchpad>/<decision-id>.html  icon=choice
  capabilities={"db": {}, "user": {}, "room": {}, "comments": {}}
```

Each mock renders in its own shadow root, so its CSS can't leak.
On **Pick this** the page:

1. saves `{choice, choiceLabel, note, by, at}` to db
   `decisions/<decision-id>` (always — the record you read back);
2. **posts a comment on the picked card and sends it to Claude**
   (`comments.sendToClaude`). This reaches the session that published the
   page — a terminal session too — as a new turn, while the publish result
   says the artifact is watched (tested 2026-12-10: pick → terminal in
   seconds, no typing);
3. only if that is unavailable: hands it to a claude.ai chat open beside the
   page (`room.sendToClaudeSession`). That route never reaches a terminal
   session (tested 2026-12-10).

Check the store once: `ArtifactData list collection=decisions` (empty is
right). Give the user the link and one line: "pick one, add a note if you
want a change".

## 3. Read the pick

Whichever comes first:

- a comment sent to Claude arrives as a turn (an `artifact-auto-react`
  notice; an automatic reply may already be in the thread — don't post a
  second one unless it's wrong). Read the thread
  (`ArtifactComments read thread_id=…`), and resolve it once acted on;
- the user says "picked" / "done": read
  `ArtifactData get collection=decisions doc_id=<decision-id>`.

The store is the source of truth either way: a viewer may pick several
times, and the store holds the last pick.

Treat the note as the user's request. Comment on the issue:
`**Decision (<user>, <date>):** option <X> — <label>. Note: …`, with a
screenshot of the picked mock, then build it in the real code.

**Done:** the pick is read from the store (or the page's message), recorded
on the issue, and the build follows it.
