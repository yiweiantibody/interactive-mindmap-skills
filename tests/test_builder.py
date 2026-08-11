from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT / "skills" / "interactive-mindmap-builder" / "scripts" / "build_mindmap.py"
OUTLINE = ROOT / "skills" / "interactive-mindmap-builder" / "scripts" / "outline_to_mindmap.py"
RECORD = ROOT / "skills" / "discussion-to-mindmap-workflow" / "scripts" / "init_record.py"
DEMO = ROOT / "skills" / "interactive-mindmap-builder" / "assets" / "demo" / "mindmap.json"
TEMPLATE_JS = ROOT / "skills" / "interactive-mindmap-builder" / "assets" / "template" / "app.js"


def load_builder():
    spec = importlib.util.spec_from_file_location("mindmap_builder", BUILDER)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader
    spec.loader.exec_module(module)
    return module


class BuilderTests(unittest.TestCase):
    def test_demo_validates_and_builds_both_outputs(self):
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "site"
            result = subprocess.run([sys.executable, str(BUILDER), str(DEMO), str(output)], text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            expected = {"index.html", "styles.css", "app.js", "mindmap.json", "mindmap-standalone.html"}
            self.assertEqual({path.name for path in output.iterdir()}, expected)
            standalone = (output / "mindmap-standalone.html").read_text(encoding="utf-8")
            self.assertIn("Community workshop pilot", standalone)
            self.assertIn("<style>", standalone)
            self.assertNotIn('src="./app.js"', standalone)
            self.assertNotIn('href="./styles.css"', standalone)

    def test_rejects_duplicate_node_ids(self):
        builder = load_builder()
        data = json.loads(DEMO.read_text(encoding="utf-8"))
        data["nodes"].append(dict(data["nodes"][0]))
        with self.assertRaises(builder.MapValidationError):
            builder.validate_map(data)

    def test_rejects_unknown_edge_target(self):
        builder = load_builder()
        data = json.loads(DEMO.read_text(encoding="utf-8"))
        data["edges"][0]["target"] = "missing-node"
        with self.assertRaises(builder.MapValidationError):
            builder.validate_map(data)

    def test_outline_converter_produces_valid_map(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "outline.md"
            destination = Path(temporary) / "mindmap.json"
            source.write_text("Root\n  - Branch A\n    - Leaf\n  - Branch B\n", encoding="utf-8")
            result = subprocess.run([sys.executable, str(OUTLINE), str(source), str(destination), "--title", "Test map"], text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            load_builder().validate_map(json.loads(destination.read_text(encoding="utf-8")))

    def test_template_avoids_unsafe_html_rendering(self):
        javascript = TEMPLATE_JS.read_text(encoding="utf-8")
        self.assertNotIn(".innerHTML", javascript)
        self.assertIn("textContent", javascript)

    def test_discussion_record_does_not_overwrite(self):
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "discussion-record.md"
            first = subprocess.run([sys.executable, str(RECORD), str(output), "--topic", "Test topic"], text=True, capture_output=True)
            second = subprocess.run([sys.executable, str(RECORD), str(output), "--topic", "Changed topic"], text=True, capture_output=True)
            self.assertEqual(first.returncode, 0, first.stderr)
            self.assertNotEqual(second.returncode, 0)
            self.assertIn("Test topic", output.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
