# Interactive Mindmap Skills

Two portable Agent Skills for turning unclear ideas into draggable, expandable HTML mindmaps.

- `interactive-mindmap-builder` converts a confirmed outline or `mindmap.json` into a responsive static site and a single-file HTML export.
- `discussion-to-mindmap-workflow` facilitates a decision-focused conversation, keeps a structured record, and hands the confirmed structure to the builder.

The generated pages use vanilla HTML, CSS, and JavaScript. They have no framework, CDN, account, or network dependency.

## Install

Clone this repository, then copy both folders from `skills/` into your agent's user skill directory.

For Codex:

```bash
mkdir -p ~/.codex/skills
cp -R skills/interactive-mindmap-builder skills/discussion-to-mindmap-workflow ~/.codex/skills/
```

For Claude Code:

```bash
mkdir -p ~/.claude/skills
cp -R skills/interactive-mindmap-builder skills/discussion-to-mindmap-workflow ~/.claude/skills/
```

Restart the agent after installation. Invoke either Skill by name, for example:

```text
Use $discussion-to-mindmap-workflow to help me clarify this strategy and turn it into an interactive mindmap.
```

## Outputs

The builder writes:

- `index.html`, `styles.css`, `app.js`, and `mindmap.json` for continued editing;
- `mindmap-standalone.html` for opening or sharing as one file.

Optional modules include a detail panel, a five-stage loop, meeting checklists, Markdown export, and print/PDF styling.

## Privacy

Examples in this repository are fictional. Do not place private transcripts, client names, unpublished budgets, credentials, or local machine paths in a public Skill repository. Keep private project instances in separate private repositories.

## Validation

```bash
python3 -m unittest discover -s tests -v
bash scripts/verify-public-repo.sh
```

## 中文

See [README.zh-CN.md](README.zh-CN.md).

## License

MIT
