# Quality gates

## Content

- Confirm the root and every direct parent-child relationship.
- Label conditional paths explicitly.
- Keep facts, assumptions, recommendations, and team decisions distinguishable.
- Do not infer relationships from proximity in a source image.

## Interaction

- Initial state shows the intended root only.
- Edges appear before newly revealed nodes.
- Expand and collapse preserve unrelated branches.
- Drag updates edges and persists positions independently for desktop and mobile.
- Drag does not trigger a node click.
- Corrupt or unavailable localStorage falls back safely.

## Accessibility and responsive layout

- All controls work with keyboard input and visible focus.
- Dynamic changes announce useful status text.
- `prefers-reduced-motion` removes nonessential animation.
- No page-level horizontal scroll at 390px.
- Print output includes the full map structure and active decision data.

## Security and privacy

- Render user strings with text nodes, not `innerHTML`.
- Accept only `https://` node links.
- Do not load remote scripts, fonts, analytics, or CDNs.
- Scan project files and Git history before public release.
