#!/bin/sh
# Copies build/help/MarkupEditor.help into the app being built.
# Debug: a missing or stale book is a warning and the build goes on. Every other
# configuration: a missing book, a stale book or a development book fails the build.
set -e

src="$SRCROOT/build/help/MarkupEditor.help"
dest="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/MarkupEditor.help"

problem() {
    if [ "$CONFIGURATION" = "Debug" ]; then
        echo "warning: Help book: $1"
    else
        echo "error: Help book: $1" >&2
        exit 1
    fi
}

# A Shortcut or Xcode PATH is minimal, so look for a Node within ^24.15.0 in the usual places.
node_ok() {
    v=$("$1" -v 2>/dev/null | sed 's/^v//') || return 1
    major=${v%%.*}
    rest=${v#*.}
    minor=${rest%%.*}
    [ "$major" = "24" ] && [ "${minor:-0}" -ge 15 ] 2>/dev/null
}

find_node() {
    for n in $(ls -d "$HOME"/.nvm/versions/node/v24.*/bin/node 2>/dev/null | sort -V -r) \
        "$(command -v node 2>/dev/null)" /opt/homebrew/bin/node /usr/local/bin/node; do
        if [ -n "$n" ] && [ -x "$n" ] && node_ok "$n"; then echo "$n"; return 0; fi
    done
    return 1
}

rm -rf "$dest"

if [ ! -d "$src" ]; then
    problem "build/help/MarkupEditor.help is missing; run node help/scripts/build.js"
    exit 0
fi

plist="$src/Contents/Info.plist"
identifier=$(plutil -extract CFBundleIdentifier raw "$plist" 2>/dev/null || true)
# A --dev book is the Debug edit loop's normal state; any other configuration refuses it.
if [ "$CONFIGURATION" != "Debug" ]; then
    case "$identifier" in
        *.dev*) problem "the book was built with --dev; rebuild it without" ;;
    esac
fi

book_hash=$(plutil -extract MEBookSourceHash raw "$plist" 2>/dev/null || true)
if node=$(find_node); then
    current=$("$node" "$SRCROOT/help/scripts/build.js" --print-source-hash 2>/dev/null) || current=""
    if [ -z "$current" ]; then
        problem "could not compute the source hash to check the book against; run node help/scripts/build.js --print-source-hash"
    elif [ "$book_hash" != "$current" ]; then
        problem "the book is older than its source; run node help/scripts/build.js"
    fi
else
    problem "no Node within ^24.15.0 was found to check the book against its source"
fi

mkdir -p "$(dirname "$dest")"
cp -R "$src" "$dest"
echo "Help book copied to $dest"
