#!/usr/bin/env bash
# Tests and builds the site, copies it to docs/ and pushes main.
# GitHub Pages serves docs/ from the main branch.
set -euo pipefail
cd "$(dirname "$0")/.."

npm test --silent
node build.mjs
rm -rf docs
cp -r dist docs
git add -A docs
git diff --cached --quiet -- docs || git commit -qm "Update the published site" -- docs
git push origin main
