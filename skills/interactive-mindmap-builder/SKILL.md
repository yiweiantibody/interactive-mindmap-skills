---
name: interactive-mindmap-builder
description: Build a responsive, draggable, progressively expanding HTML mindmap from confirmed chat text, Markdown, an indented outline, a mindmap image, or a mindmap.json file. Use when the user wants ideas, strategy, relationships, conditional branches, project stages, or meeting decisions turned into an interactive visual map with optional detail, loop, checklist, Markdown-export, and print modules.
---

# Interactive Mindmap Builder

Create a private-by-default static mindmap, then let the user decide whether to share or publish it.

## Workflow

1. Inspect the input and identify the intended root, direct parent-child relationships, conditional paths, cross-links, and optional modules.
2. If the input is an image, transcribe the visible structure and ask the user to confirm it before generating files. Do not silently invent unreadable labels or connections.
3. Separate source facts from inferred structure. Mark uncertain nodes instead of presenting guesses as confirmed relationships.
4. Normalize the confirmed structure to `mindmap.json`. Read [references/schema.md](references/schema.md) before authoring or editing that file.
5. Generate the site with `scripts/build_mindmap.py`.
6. Preview and test the project and standalone exports. Read [references/quality-gates.md](references/quality-gates.md) for required checks.
7. Report the output paths and unresolved content questions. Do not deploy, publish, push, or change repository visibility without explicit approval.

## Quick start

Convert an indented outline:

```bash
python3 scripts/outline_to_mindmap.py outline.md mindmap.json --title "Product direction"
```

Build both output forms:

```bash
python3 scripts/build_mindmap.py mindmap.json output/
```

The output folder contains editable project files plus `mindmap-standalone.html`.

## Interaction contract

- Show only the root and any explicitly `initiallyVisible` nodes at first.
- Reveal direct edges before child nodes.
- Keep already expanded sibling branches visible.
- Let users drag nodes; update edges continuously and save desktop/mobile positions separately.
- Prevent a drag from accidentally triggering a click.
- Use real buttons or links, visible focus, keyboard activation, status announcements, and reduced-motion support.
- Never introduce page-level horizontal scrolling at mobile widths.

## Visual contract

Use transparent paper-colored nodes with dark text and outlined rings. The default theme is paper, ink, red, and blue. Reserve red and blue for semantic emphasis; use a dashed outline for conditional nodes. Do not make every node equally prominent.

Treat theme values as data. Preserve the interaction skeleton when changing colors, fonts, titles, or accents.

## Optional modules

Enable modules only when the content needs them:

- `details`: node-specific explanatory text.
- `loop`: a three-to-seven-stage validation or process cycle.
- `checklist`: meeting decisions with owner, date, option, amount, notes, and completion.
- `exportMarkdown`: map and decision export.
- `print`: print/PDF layout.

Keep a plain interactive map as the default.

## Privacy

Keep private source material and generated instances outside a public Skill repository. Use fictional demo content. Before public release, scan current files and full Git history for credentials, personal data, private names, local paths, and sensitive filenames.
