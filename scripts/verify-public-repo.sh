#!/usr/bin/env bash
set -euo pipefail

repo_root=$(cd "$(dirname "$0")/.." && pwd)
cd "$repo_root"

fail=0

if ! command -v rg >/dev/null 2>&1; then
  printf 'FAIL required command missing: rg\n'
  exit 2
fi

tracked_or_candidate_files() {
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    git ls-files -co --exclude-standard -z
  else
    find . -type f \
      -not -path './.git/*' \
      -not -name '._*' \
      -not -name '.DS_Store' \
      -print0
  fi | while IFS= read -r -d '' file; do
    case "$file" in
      scripts/verify-public-repo.sh|./scripts/verify-public-repo.sh) continue ;;
    esac
    printf '%s\0' "$file"
  done
}

scan_content() {
  local pattern=$1
  local label=$2
  local output
  output=$(tracked_or_candidate_files | xargs -0 rg -n -i --no-messages -- "$pattern" || true)
  if [[ -n "$output" ]]; then
    printf 'FAIL %s\n%s\n' "$label" "$output"
    fail=1
  else
    printf 'PASS %s\n' "$label"
  fi
}

scan_names() {
  local output
  output=$(tracked_or_candidate_files | tr '\0' '\n' | rg -i '(^|/)(\.env($|\.)|.*\.(key|pem)$|.*credential.*|\.DS_Store|\._.*)$' || true)
  if [[ -n "$output" ]]; then
    printf 'FAIL sensitive filenames\n%s\n' "$output"
    fail=1
  else
    printf 'PASS sensitive filenames\n'
  fi
}

scan_content 'ghp_|github_pat_|sk-[A-Za-z0-9]|AKIA[0-9A-Z]{16}|password[[:space:]]*=|api_key[[:space:]]*=|BEGIN [A-Z ]*PRIVATE KEY' 'secret patterns'
scan_content '/Users/|/Volumes/|Mobile Documents|iCloud~md~obsidian' 'local absolute paths'
scan_content '@gmail\.com' 'personal email patterns'
scan_content 'client[-_ ]?secret|access[-_ ]?token|refresh[-_ ]?token' 'credential labels'
scan_names

if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && git rev-list --all | head -1 | rg -q '.'; then
  accepted_merge_commit='05ffd4f98c613887a6daf757383db5356c388f88'
  accepted_merge_author='Yiwei <yiweiantibody@gmail.com>'
  approved_person='Yiwei Chen <308125842+yiweiantibody@users.noreply.github.com>'
  approved_rebase_committer='Yiwei <308125842+yiweiantibody@users.noreply.github.com>'
  approved_github='GitHub <noreply@github.com>'

  git log --all --format='%H%x09%an <%ae>%x09%cn <%ce>' | while IFS=$'\t' read -r commit author committer; do
    if [[ "$author" != "$approved_person" ]]; then
      if [[ "$commit" == "$accepted_merge_commit" ]] && [[ "$author" == "$accepted_merge_author" ]]; then
        printf 'NOTICE accepted historical Git author on %s: %s\n' "$commit" "$author"
      else
        printf 'FAIL unexpected Git author on %s: %s\n' "$commit" "$author"
        exit 9
      fi
    fi

    if [[ "$committer" != "$approved_person" ]] && [[ "$committer" != "$approved_rebase_committer" ]] && [[ "$committer" != "$approved_github" ]]; then
      printf 'FAIL unexpected Git committer on %s: %s\n' "$commit" "$committer"
      exit 9
    fi
  done || fail=1

  history_names=$(git log --all --name-only --format= | rg -i '(^|/)(\.env($|\.)|.*\.(key|pem)$|.*credential.*|\.DS_Store|\._.*)$' || true)
  if [[ -n "$history_names" ]]; then
    printf 'FAIL sensitive filenames in history\n%s\n' "$history_names"
    fail=1
  else
    printf 'PASS sensitive filenames in history\n'
  fi

  revisions=$(git rev-list --all)
  if [[ -n "$revisions" ]]; then
    history_content=$(git grep -I -n -E 'ghp_|github_pat_|sk-[A-Za-z0-9]|AKIA[0-9A-Z]{16}|password[[:space:]]*=|api_key[[:space:]]*=|BEGIN [A-Z ]*PRIVATE KEY|/Users/|/Volumes/|Mobile Documents|iCloud~md~obsidian|@gmail\.com' $revisions -- . ':(exclude)scripts/verify-public-repo.sh' 2>/dev/null || true)
    if [[ -n "$history_content" ]]; then
      printf 'FAIL private patterns in history\n%s\n' "$history_content"
      fail=1
    else
      printf 'PASS private patterns in history\n'
    fi
  fi
fi

exit "$fail"
