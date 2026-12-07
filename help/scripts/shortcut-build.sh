#!/bin/sh
# Build Help book: run help/scripts/build.js on the repository that holds the saved page MarkupEditor passes as $1.
# Arguments after $1 go to build.js, so the Shortcut's shell line adds --flush or --revision N only when wanted.
#
# A Shortcut's PATH is minimal, so this picks the highest nvm Node 24; build.js checks the exact ^24.15.0.
# Every early stop prints exit=2 last and exits 0, so MarkupEditor shows the message rather than a bare failure.
# If node itself fails before build.js can report, its output is shown and exit=<code> is printed last.
stop() {
    echo "$1"
    echo "exit=2"
    exit 0
}

if [ -z "$1" ]; then
    stop "Save the page first: MarkupEditor passes the saved file's path, and this document has none."
fi
page="$1"
shift

bin=$(ls -d "$HOME"/.nvm/versions/node/v24.*/bin 2>/dev/null | sort -V | tail -n 1)
[ -n "$bin" ] || stop "No Node 24 found under $HOME/.nvm/versions/node. Install one with nvm."
PATH="$bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export PATH

repo=$(cd "$(dirname "$page")" 2>/dev/null && pwd -P)
while [ -n "$repo" ] && [ "$repo" != "/" ]; do
    if [ -d "$repo/help/book" ] && [ -f "$repo/package.json" ]; then break; fi
    repo=$(dirname "$repo")
done
if [ -z "$repo" ] || [ "$repo" = "/" ]; then
    stop "$page is not inside a repository that holds help/book and package.json."
fi

out=$(node "$repo/help/scripts/build.js" --shortcut "$@" 2>&1)
code=$?
printf '%s\n' "$out"
[ $code -eq 0 ] || echo "exit=$code"
exit 0
