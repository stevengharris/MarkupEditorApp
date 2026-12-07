#!/bin/sh
# Reload Help: makes Help show the book that is in the running Debug app.
#
# Help serves the new book only from the second helpd started after a restart. This restarts helpd,
# opens the book once so a helpd starts and indexes, then restarts helpd and quits Tips (which hosts the
# Help window) so the next open, which you do from the app, starts the second one.
# MarkupEditor must already be running; restarting helpd before the app is up leaves Help unavailable.
# Run it yourself, for example from a Shortcut; the build never runs it.
#
# It waits until the helpd it started logs that it deleted the outdated cached index, about 10 seconds after
# it starts for a small book, then restarts it. HELP_WAIT is the most seconds to wait for that line.
book="help:openbook=MarkupEditor%20Help"
wait="${HELP_WAIT:-60}"

stop() {
    echo "$1"
    exit 1
}

# Launch Services still routes to a process that was just killed, so open fails with -600 until it is gone.
restart() {
    killall helpd 2>/dev/null
    killall Tips 2>/dev/null
    tries=0
    while pgrep -x Tips >/dev/null; do
        tries=$((tries + 1))
        [ "$tries" -le 20 ] || stop "Tips did not quit."
        sleep 0.5
    done
    return 0
}

open_book() {
    tries=0
    until open "$book"; do
        tries=$((tries + 1))
        [ "$tries" -le 5 ] || stop "open could not reach Help."
        sleep 1
    done
}

pgrep -x MarkupEditor >/dev/null || stop "Run MarkupEditor from Xcode first, then run this again."

echo "Reloading Help requires restarting helpd for this app and then opening Help once to start indexing. The script leaves Help open until helpd logs that its cache has been reset, and then closes it. The script times out after $wait seconds if needed. Afterward, open Help again from the app to see the revised book."

restart
open_book

tries=0
until pid=$(pgrep -x helpd); do
    tries=$((tries + 1))
    [ "$tries" -le 30 ] || stop "helpd did not start after opening the book."
    sleep 0.5
done

# log show can lag a few seconds behind the event, so ask repeatedly rather than once.
indexed() {
    log show --last 5m --info --predicate "processIdentifier == $pid AND eventMessage CONTAINS \"deleted outdated cached index\"" 2>/dev/null |
        grep -q 'deleted outdated cached index'
}
tries=0
until indexed; do
    tries=$((tries + 1))
    if [ "$tries" -gt $((wait / 2)) ]; then
        echo "helpd did not report that it finished indexing within $wait seconds; going on."
        break
    fi
    sleep 2
done
sleep 3

restart
echo "Done. Open Help again from the app to see the revised book."
