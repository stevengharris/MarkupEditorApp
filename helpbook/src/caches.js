import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

export const BOOK_ID = 'com.stevengharris.MarkupEditorApp.help'

const FLUSH_DIRS = [
    'Library/Caches/com.apple.helpd', 'Library/Caches/com.apple.tipsd',
    'Library/HTTPStorages/com.apple.helpd', 'Library/HTTPStorages/com.apple.tipsd',
]

// Ends each process by name; one that is not running is not a failure.
export function killProcesses(names) {
    for (const name of names) spawnSync('killall', [name], { stdio: 'ignore' })
}

export function flushCaches(home, kill) {
    for (const dir of FLUSH_DIRS) fs.rmSync(path.join(home, dir), { recursive: true, force: true })
    kill(['helpd', 'tipsd', 'Tips'])
}

// Removes the cache entries of earlier development builds, then stops helpd so the next Help open
// registers the new book.
export function dropDevBooks(home, kill) {
    const walk = (dir, depth) => {
        if (depth > 3 || !fs.existsSync(dir)) return
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name)
            if (entry.name.startsWith(`${BOOK_ID}.dev`)) fs.rmSync(full, { recursive: true, force: true })
            else if (entry.isDirectory()) walk(full, depth + 1)
        }
    }
    walk(path.join(home, 'Library/Caches/com.apple.helpd'), 0)
    kill(['helpd'])
}
