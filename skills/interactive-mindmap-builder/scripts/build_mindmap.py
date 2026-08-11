#!/usr/bin/env python3
"""Validate mindmap JSON and build editable plus standalone static outputs."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

ID_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
TONES = {"ink", "red", "blue", "conditional"}


class MapValidationError(ValueError):
    """Raised when a mindmap document violates the public schema."""


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise MapValidationError(message)


def validate_map(data: object) -> dict:
    _require(isinstance(data, dict), "The document must be a JSON object.")
    _require(data.get("version") == 1, "version must be 1.")
    meta = data.get("meta")
    _require(isinstance(meta, dict), "meta must be an object.")
    _require(isinstance(meta.get("title"), str) and meta["title"].strip(), "meta.title is required.")

    nodes = data.get("nodes")
    edges = data.get("edges")
    _require(isinstance(nodes, list) and nodes, "nodes must be a non-empty array.")
    _require(isinstance(edges, list), "edges must be an array.")

    ids: set[str] = set()
    for index, node in enumerate(nodes):
        _require(isinstance(node, dict), f"nodes[{index}] must be an object.")
        node_id = node.get("id")
        _require(isinstance(node_id, str) and ID_PATTERN.fullmatch(node_id), f"nodes[{index}].id is invalid.")
        _require(node_id not in ids, f"Duplicate node id: {node_id}")
        ids.add(node_id)
        _require(isinstance(node.get("label"), str) and node["label"].strip(), f"Node {node_id} needs a label.")
        _require(node.get("tone", "ink") in TONES, f"Node {node_id} has an unsupported tone.")
        position = node.get("position")
        _require(isinstance(position, dict), f"Node {node_id} needs desktop and mobile positions.")
        for bucket in ("desktop", "mobile"):
            point = position.get(bucket)
            _require(isinstance(point, dict), f"Node {node_id} is missing {bucket} position.")
            for axis in ("x", "y"):
                value = point.get(axis)
                _require(isinstance(value, (int, float)) and not isinstance(value, bool), f"Node {node_id} {bucket}.{axis} must be numeric.")
                _require(0 <= value <= 100, f"Node {node_id} {bucket}.{axis} must be between 0 and 100.")
        href = node.get("href")
        _require(href is None or (isinstance(href, str) and href.startswith("https://")), f"Node {node_id} href must use https://")

    incoming = {node_id: 0 for node_id in ids}
    edge_keys: set[tuple[str, str]] = set()
    for index, edge in enumerate(edges):
        _require(isinstance(edge, dict), f"edges[{index}] must be an object.")
        source, target = edge.get("source"), edge.get("target")
        _require(source in ids and target in ids, f"Edge {index} references an unknown node.")
        _require(source != target, f"Edge {index} cannot connect a node to itself.")
        _require((source, target) not in edge_keys, f"Duplicate edge: {source} -> {target}")
        edge_keys.add((source, target))
        incoming[target] += 1

    roots = [node_id for node_id, count in incoming.items() if count == 0]
    _require(len(roots) == 1, f"The map must have exactly one root; found {len(roots)}.")
    root = roots[0]
    root_node = next(node for node in nodes if node["id"] == root)
    _require(root_node.get("initiallyVisible", False), "The root node must be initiallyVisible.")

    reachable = {root}
    changed = True
    while changed:
        changed = False
        for edge in edges:
            if edge["source"] in reachable and edge["target"] not in reachable:
                reachable.add(edge["target"])
                changed = True
    _require(reachable == ids, "Every node must be reachable from the root.")

    modules = data.get("modules", {})
    _require(isinstance(modules, dict), "modules must be an object.")
    loop = modules.get("loop", {})
    if isinstance(loop, dict) and loop.get("enabled"):
        stages = loop.get("stages")
        _require(isinstance(stages, list) and 3 <= len(stages) <= 7, "An enabled loop needs 3 to 7 stages.")
        triggers = loop.get("triggerNodeIds", [])
        _require(isinstance(triggers, list) and all(item in ids for item in triggers), "Loop triggerNodeIds must name existing nodes.")
        for index, stage in enumerate(stages):
            _require(isinstance(stage, dict), f"Loop stage {index} must be an object.")
            _require(all(isinstance(stage.get(key), str) and stage[key].strip() for key in ("code", "title", "body")), f"Loop stage {index} needs code, title, and body.")
    checklist = modules.get("checklist", {})
    if isinstance(checklist, dict) and checklist.get("enabled"):
        items = checklist.get("items")
        _require(isinstance(items, list) and items, "An enabled checklist needs items.")
        checklist_ids: set[str] = set()
        for index, item in enumerate(items):
            _require(isinstance(item, dict), f"Checklist item {index} must be an object.")
            item_id = item.get("id")
            _require(isinstance(item_id, str) and ID_PATTERN.fullmatch(item_id), f"Checklist item {index} has an invalid id.")
            _require(item_id not in checklist_ids, f"Duplicate checklist id: {item_id}")
            checklist_ids.add(item_id)
            _require(isinstance(item.get("question"), str) and item["question"].strip(), f"Checklist item {item_id} needs a question.")
            options = item.get("options")
            _require(isinstance(options, list) and options and all(isinstance(option, str) for option in options), f"Checklist item {item_id} needs string options.")
    return data


def _safe_json(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False, indent=2).replace("<", "\\u003c")


def build(source: Path, output: Path) -> list[Path]:
    data = validate_map(json.loads(source.read_text(encoding="utf-8")))
    skill_root = Path(__file__).resolve().parent.parent
    template = skill_root / "assets" / "template"
    required = [template / "index.html", template / "styles.css", template / "app.js"]
    for path in required:
        _require(path.is_file(), f"Missing template asset: {path.name}")

    output.mkdir(parents=True, exist_ok=True)
    payload = _safe_json(data)
    html_template = required[0].read_text(encoding="utf-8")
    _require("__MINDMAP_DATA__" in html_template, "Template data placeholder is missing.")
    project_html = html_template.replace("__MINDMAP_DATA__", payload)
    project_html = project_html.replace("__MINDMAP_TITLE__", _escape_title(data["meta"]["title"]))

    written = []
    index_path = output / "index.html"
    index_path.write_text(project_html, encoding="utf-8")
    written.append(index_path)
    for name in ("styles.css", "app.js"):
        destination = output / name
        shutil.copyfile(template / name, destination)
        written.append(destination)
    json_path = output / "mindmap.json"
    json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    written.append(json_path)

    css = (template / "styles.css").read_text(encoding="utf-8")
    js = (template / "app.js").read_text(encoding="utf-8").replace("</script", "<\\/script")
    standalone = project_html.replace('<link rel="stylesheet" href="./styles.css">', f"<style>\n{css}\n</style>")
    standalone = standalone.replace('<script src="./app.js"></script>', f"<script>\n{js}\n</script>")
    standalone_path = output / "mindmap-standalone.html"
    standalone_path.write_text(standalone, encoding="utf-8")
    written.append(standalone_path)
    return written


def _escape_title(value: str) -> str:
    return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Path to mindmap.json")
    parser.add_argument("output", type=Path, help="Output directory")
    args = parser.parse_args(argv)
    try:
        written = build(args.source, args.output)
    except (OSError, json.JSONDecodeError, MapValidationError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1
    for path in written:
        print(path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
