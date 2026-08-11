# `mindmap.json` schema

## Required top-level fields

```json
{
  "version": 1,
  "meta": {
    "title": "Example strategy",
    "subtitle": "A short framing sentence",
    "eyebrow": "INTERACTIVE MAP",
    "storageKey": "example-strategy-v1",
    "language": "en"
  },
  "theme": {
    "paper": "#F1EDD8",
    "ink": "#191713",
    "red": "#93181E",
    "blue": "#3E6280"
  },
  "nodes": [],
  "edges": [],
  "modules": {}
}
```

`version` must be `1`. `meta.title`, at least one node, and valid edges are required. `storageKey` must be unique to the generated project so unrelated maps cannot overwrite each other's browser state.

## Nodes

```json
{
  "id": "root",
  "label": "How does the project work?",
  "note": "Optional short note",
  "tone": "red",
  "initiallyVisible": true,
  "position": {
    "desktop": { "x": 50, "y": 12 },
    "mobile": { "x": 50, "y": 5 }
  },
  "detail": {
    "title": "Optional detail title",
    "body": "Plain text only"
  },
  "href": "https://example.com"
}
```

- `id`: unique lowercase letters, numbers, and hyphens.
- `label`: visible node text.
- `note`: optional secondary line.
- `tone`: `ink`, `red`, `blue`, or `conditional`.
- `initiallyVisible`: normally true only for the root.
- `position`: percentages inside the stage; values must be between 0 and 100.
- `detail`: optional text displayed in the detail panel.
- `href`: optional `https://` link. Linked nodes open in a new tab.

## Edges

```json
{ "source": "root", "target": "branch-a", "tone": "ink", "conditional": false }
```

Every source and target must name an existing node. A node may have multiple incoming edges. Use `conditional: true` only when the connection depends on an explicit condition.

## Modules

```json
{
  "details": { "enabled": true },
  "loop": {
    "enabled": true,
    "title": "Validation loop",
    "triggerNodeIds": ["branch-a"],
    "stages": [
      { "code": "S1", "title": "Define", "body": "Define the measurable outcome." },
      { "code": "S2", "title": "Test", "body": "Run the smallest useful test." },
      { "code": "S3", "title": "Learn", "body": "Use evidence to choose the next cycle." }
    ]
  },
  "checklist": {
    "enabled": true,
    "items": [
      {
        "id": "decision-1",
        "question": "Who owns the next validation?",
        "options": ["Unassigned", "Team A", "Team B"]
      }
    ]
  },
  "exportMarkdown": true,
  "print": true
}
```

Loop stages must contain three to seven items. Checklist IDs must be unique. Keep all user-entered checklist state in versioned localStorage; never embed it into the source JSON automatically.
