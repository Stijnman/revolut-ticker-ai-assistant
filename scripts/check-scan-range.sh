#!/usr/bin/env bash
# Validate event-provided commit IDs before a secret scanner runs.
set -euo pipefail

fail() { printf 'Invalid scan range: %s\n' "$1" >&2; exit 1; }
[[ $# -eq 2 ]] || fail "expected base and head commit IDs"
base=$1
head=$2

for sha in "$base" "$head"; do
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || fail "expected full hexadecimal commit ID"
  [[ "$sha" != 0000000000000000000000000000000000000000 ]] || fail "zero commit ID"
  [[ "$(git cat-file -t "$sha" 2>/dev/null || true)" == commit ]] || fail "commit unavailable"
done
[[ "$base" != "$head" ]] || fail "base and head are identical"
[[ "$(git rev-parse HEAD)" == "$head" ]] || fail "checkout does not match head"
git merge-base "$base" "$head" >/dev/null || fail "no common history"
[[ -n "$(git rev-list --max-count=1 "$base..$head")" ]] || fail "no commits in scan range"
printf 'Validated distinct, available scan base and head.\n'
