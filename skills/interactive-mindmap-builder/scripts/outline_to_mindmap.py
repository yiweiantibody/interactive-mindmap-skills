#!/usr/bin/env python3
"""Convert a Markdown or indented outline into a starter mindmap.json."""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

BULLET = re.compile(r"^(?:[-+*]|\d+[.)])\s+")
HEADING = re.compile(r"^(#{1,6})\s+")


def parse_lines(text: str) -> list[tuple[int, str]]:
    parsed: list[tuple[int, str]] = []
    for raw in text.splitlines():
        if not raw.strip():
            continue
        heading = HEADING.match(raw.lstrip())
        if heading:
            level = len(heading.group(1)) - 1
            label = HEADING.sub("", raw.lstrip(), count=1).strip()
        else:
            spaces = len(raw) - len(raw.lstrip(" \t"))
            level = spaces // 2
            label = BULLET.sub("", raw.lstrip(), count=1).strip()
        if label:
            parsed.append((max(0, level), label))
    return parsed


def convert(text: str, title: str | None = None) -> dict:
    outline = parse_lines(text)
    if not outline:
        raise ValueError("The outline contains no usable lines.")
    base_level = min(level for level, _ in outline)
    outline = [(level - base_level, label) for level, label in outline]
    if outline[0][0] != 0:
        outline[0] = (0, outline[0][1])

    roots = [item for item in outline if item[0] == 0]
    synthetic_root = len(roots) > 1
    nodes: list[dict] = []
    edges: list[dict] = []
    stack: list[str] = []
    levels: dict[str, int] = {}

    if synthetic_root:
        root_id = "root"
        nodes.append(_node(root_id, title or "Mindmap", 0, 0))
        stack = [root_id]
        levels[root_id] = 0

    for index, (raw_level, label) in enumerate(outline, start=1):
        level = raw_level + (1 if synthetic_root else 0)
        node_id = f"node-{index}"
        nodes.append(_node(node_id, label, level, index))
        levels[node_id] = level
        if not stack:
            stack = [node_id]
            continue
        while len(stack) > level:
            stack.pop()
        if len(stack) < level:
            level = len(stack)
            levels[node_id] = level
        parent = stack[level - 1] if level > 0 else stack[0]
        if level == 0:
            raise ValueError("Multiple top-level entries require --title so a synthetic root can be used.")
        edges.append({"source": parent, "target": node_id, "tone": "ink", "conditional": False})
        if len(stack) == level:
            stack.append(node_id)
        else:
            stack[level] = node_id
            del stack[level + 1 :]

    _position_nodes(nodes, levels)
    nodes[0]["initiallyVisible"] = True
    return {
        "version": 1,
        "meta": {
            "title": title or nodes[0]["label"],
            "subtitle": "Click a node to reveal its direct children.",
            "eyebrow": "INTERACTIVE MINDMAP",
            "storageKey": _storage_key(title or nodes[0]["label"]),
            "language": "en",
        },
        "theme": {"paper": "#F1EDD8", "ink": "#191713", "red": "#93181E", "blue": "#3E6280"},
        "nodes": nodes,
        "edges": edges,
        "modules": {"details": {"enabled": False}, "exportMarkdown": True, "print": True},
    }


def _node(node_id: str, label: str, level: int, order: int) -> dict:
    return {
        "id": node_id,
        "label": label,
        "tone": "red" if level == 0 else "ink",
        "initiallyVisible": False,
        "position": {"desktop": {"x": 50, "y": 50}, "mobile": {"x": 50, "y": 50}},
        "_level": level,
        "_order": order,
    }


def _position_nodes(nodes: list[dict], levels: dict[str, int]) -> None:
    by_level: dict[int, list[dict]] = defaultdict(list)
    for node in nodes:
        by_level[levels[node["id"]]].append(node)
    for level, group in by_level.items():
        if level == 0:
            group[0]["position"] = {"desktop": {"x": 50, "y": 10}, "mobile": {"x": 50, "y": 4}}
        else:
            radius = min(13 + level * 12, 42)
            for index, node in enumerate(group):
                angle = -math.pi / 2 + 2 * math.pi * index / max(1, len(group)) + level * 0.24
                node["position"] = {
                    "desktop": {"x": round(50 + radius * math.cos(angle), 2), "y": round(48 + radius * math.sin(angle), 2)},
                    "mobile": {"x": 24 if index % 2 == 0 else 76, "y": min(10 + (level * 13) + index * 5, 96)},
                }
        for node in group:
            node.pop("_level", None)
            node.pop("_order", None)


def _storage_key(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return (slug or "interactive-mindmap") + "-v1"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--title")
    args = parser.parse_args(argv)
    try:
        data = convert(args.source.read_text(encoding="utf-8"), args.title)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (OSError, ValueError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1
    print(args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
