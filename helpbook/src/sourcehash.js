import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// Files whose change makes a built book stale: the book source and the build's code. Dot names
// and *.profraw are skipped everywhere, README.md at the top of the source, and node_modules, test and the two shell scripts, which do not shape the book, in the code.
function listFiles(dir, prefix, skip) {
    const found = []
    const walk = (current, rel) => {
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
            const entryRel = rel ? `${rel}/${entry.name}` : entry.name
            if (entry.name.startsWith('.') || entry.name.endsWith('.profraw') || skip.has(entryRel)) continue
            const full = path.join(current, entry.name)
            if (entry.isDirectory()) walk(full, entryRel)
            else if (entry.isFile()) found.push({ key: `${prefix}/${entryRel}`, full })
        }
    }
    walk(dir, '')
    return found
}

const length = n => {
    const buffer = Buffer.alloc(8)
    buffer.writeBigUInt64BE(BigInt(n))
    return buffer
}

// One SHA-256 over every file's key and bytes, each length-prefixed, in bytewise key order.
// The keys are fixed names, so a source folder given with --source hashes like docs/help.
export function sourceHash(repoRoot, sourceDir) {
    const files = [
        ...listFiles(sourceDir, 'docs/help', new Set(['README.md'])),
        ...listFiles(path.join(repoRoot, 'helpbook'), 'helpbook', new Set(['node_modules', 'test', 'copy-book.sh', 'reload-help.sh', 'shortcut-build.sh'])),
    ].map(f => ({ ...f, keyBytes: Buffer.from(f.key) }))
    files.sort((a, b) => Buffer.compare(a.keyBytes, b.keyBytes))
    const hash = crypto.createHash('sha256')
    for (const { keyBytes, full } of files) {
        const bytes = fs.readFileSync(full)
        hash.update(length(keyBytes.length)).update(keyBytes).update(length(bytes.length)).update(bytes)
    }
    return hash.digest('hex')
}
