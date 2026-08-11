# Builder handoff

Before invoking `$interactive-mindmap-builder`, confirm:

- one explicit root;
- each direct edge and any shared child;
- conditional branches and their conditions;
- which nodes appear initially;
- which nodes receive red, blue, conditional, or neutral emphasis;
- whether details, a loop, a checklist, Markdown export, or print are needed;
- the approved output directory and privacy boundary.

Create `mindmap.json` using the builder's `references/schema.md`. Run the builder from its installed Skill directory. If the sibling Skill is unavailable, stop and tell the user to install it; do not recreate a second ad hoc renderer.

After generation, return unresolved content questions to the discussion record rather than hiding them in code comments.
