#!/usr/bin/env python3
"""Create a structured discussion record without overwriting existing work."""

from __future__ import annotations

import argparse
import datetime as dt
import sys
from pathlib import Path

TEMPLATE = """# Discussion record: {topic}

> Started: {date}
> Status: Clarifying structure

## Goal and audience

- Goal:
- Audience:
- Decision or understanding this map must support:

## Verified facts

-

## Assumptions and uncertainty

-

## User preferences

-

## Team decisions

- None confirmed yet.

## Open questions

### Active question

-

### Parked questions

-

## Actions

| Action | Owner | Due | Expected evidence | Status |
|---|---|---|---|---|
| | | | | |

## Key quotes

-

## Current map outline

- Root:

## Change log

- {date}: Record initialized.
"""


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--topic", required=True)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args(argv)
    if args.output.exists() and not args.force:
        print(f"ERROR: {args.output} already exists; use --force only with explicit approval.", file=sys.stderr)
        return 1
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(TEMPLATE.format(topic=args.topic, date=dt.date.today().isoformat()), encoding="utf-8")
    print(args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
