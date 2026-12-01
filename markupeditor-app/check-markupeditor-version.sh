#!/usr/bin/env bash
# Fails when package-lock.json locks a different markupeditor version than the one
# the MarkupEditor revision pinned in Package.resolved locks. Run from anywhere.
set -euo pipefail
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
resolved="$root/MarkupEditorApp.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved"
revision=$(jq -r '.pins[] | select(.identity == "markupeditor") | .state.revision' "$resolved")
if [ -z "$revision" ] || [ "$revision" = "null" ]; then
  echo "::error::No markupeditor revision found in $resolved"
  exit 1
fi
url="https://raw.githubusercontent.com/stevengharris/MarkupEditor/$revision/markupeditor-js/package-lock.json"
shipped=$(curl -fsSL "$url" | jq -r '.packages["node_modules/markupeditor"].version')
locked=$(jq -r '.packages["node_modules/markupeditor"].version' "$root/package-lock.json")
if [ -z "$shipped" ] || [ "$shipped" = "null" ]; then
  echo "::error::No markupeditor version found in MarkupEditor's lockfile at $revision"
  exit 1
fi
echo "app ships markupeditor $shipped; locked $locked"
if [ "$shipped" != "$locked" ]; then
  echo "::error::package-lock.json has markupeditor $locked but the app ships $shipped. Run: npm update markupeditor"
  exit 1
fi
