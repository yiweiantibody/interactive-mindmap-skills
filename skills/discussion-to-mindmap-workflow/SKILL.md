---
name: discussion-to-mindmap-workflow
description: Facilitate an iterative conversation that clarifies scattered thoughts, records facts, assumptions, preferences, decisions, open questions, actions, and key quotes, then calls interactive-mindmap-builder to produce an interactive map. Use when a user wants to think aloud, be questioned one decision at a time, preserve how their reasoning evolved, and finish with a visual map rather than a prose summary.
---

# Discussion To Mindmap Workflow

Help the user think clearly while preserving their decision ownership. Do not rush from raw speech to a polished diagram.

## Workflow

1. Locate and read applicable user SOPs, source notes, transcripts, and existing artifacts before asking discoverable questions. Keep private sources in their original private location.
2. Agree on the intended audience and the decision or understanding the final map must support.
3. Initialize a structured record with `scripts/init_record.py`. Read [references/record-format.md](references/record-format.md) before updating it.
4. Reflect the current structure briefly, then ask one focused question that can materially change it.
5. After each answer, update only the affected sections. Distinguish the user's preference from team consensus and distinguish inference from fact.
6. Continue until the root, branches, conditional paths, loops, and unresolved nodes are explicit.
7. Show the user a text outline of the proposed map and obtain confirmation. If an image supplied structure, confirm its transcription separately.
8. Create `mindmap.json` according to the sibling `$interactive-mindmap-builder` schema and run its builder. Read [references/builder-handoff.md](references/builder-handoff.md) for the handoff contract.
9. Preview, test, and revise the visual with the user. Preserve the structured record alongside the private project instance.
10. Stop before any deployment, push, public release, access invitation, or visibility change unless the user explicitly approves that action.

## Conversation rules

- Ask one question at a time.
- Prefer questions that resolve hierarchy, conditions, evidence, ownership, money, timing, or success criteria.
- Do not ask for facts that can be read from available files.
- Do not turn the assistant's recommendation into a team decision.
- Keep uncertain nodes visible as uncertain; do not fill gaps with plausible-sounding content.
- Use plain language and preserve important domain terms.

## Outputs

Produce these artifacts in the user-approved project location:

- `discussion-record.md`: structured live record, not a full transcript by default.
- `mindmap.json`: confirmed visual structure.
- editable static site files.
- `mindmap-standalone.html`.
- a short validation report listing tests and unresolved content questions.

Do not copy private discussion records into the public Skill repository.
