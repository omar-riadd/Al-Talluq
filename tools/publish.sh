#!/usr/bin/env bash
# Tests, builds and publishes dist/ to the gh-pages branch, which GitHub Pages serves.
# Every publish is a new commit on that branch; nothing is ever force-pushed.
set -euo pipefail
cd "$(dirname "$0")/.."

npm test --silent
node build.mjs

git fetch -q origin gh-pages 2>/dev/null || true
parent=$(git rev-parse -q --verify origin/gh-pages || true)

index=$(mktemp -u)
export GIT_INDEX_FILE="$index"
git --work-tree=dist add -Af .
tree=$(git write-tree)
unset GIT_INDEX_FILE
rm -f "$index"

commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publish $(git rev-parse --short HEAD)")
git push origin "$commit:refs/heads/gh-pages"
