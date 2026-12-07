import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'reload-help.sh')

let tmp, stubs, log

beforeEach(() => {
    tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reloadhelp-')))
    stubs = path.join(tmp, 'stubs')
    log = path.join(tmp, 'calls.log')
    fs.mkdirSync(stubs)
    // killall and open record their arguments; pgrep succeeds unless told a process is absent; sleep does nothing.
    stub('killall', 'echo "killall $*" >> "$CALLS"\n[ -n "$FAKE_KILLALL_FAILS" ] && exit 1\nexit 0')
    // open fails FAKE_OPEN_FAILS times before succeeding, counted in a file.
    stub('open', 'echo "open $*" >> "$CALLS"\nn=$(cat "$CALLS.fails" 2>/dev/null || echo 0)\n[ "$n" -lt "${FAKE_OPEN_FAILS:-0}" ] || exit 0\necho $((n + 1)) > "$CALLS.fails"\nexit 1')
    stub('pgrep', 'for a in "$@"; do last=$a; done\ncase "$last" in\n  MarkupEditor) [ -z "$FAKE_NO_APP" ] ;;\n  helpd) [ -z "$FAKE_NO_HELPD" ] && echo 123 ;;\n  Tips) [ -n "$FAKE_TIPS_STAYS" ] ;;\nesac')
    stub('sleep', 'echo "sleep $*" >> "$CALLS"')
    // log records its arguments apart from the other calls and prints helpd's indexing line when FAKE_INDEXED is set.
    stub('log', 'echo "$*" >> "$CALLS.log"\n[ -n "$FAKE_INDEXED" ] && echo "helpd: Successfully deleted outdated cached index"\nexit 0')
})

afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }))

function stub(name, body) {
    const file = path.join(stubs, name)
    fs.writeFileSync(file, `#!/bin/sh\n${body}\n`)
    fs.chmodSync(file, 0o755)
}

function run(extraEnv = {}) {
    const result = spawnSync('/bin/sh', [SCRIPT], {
        encoding: 'utf8', env: { PATH: `${stubs}:/usr/bin:/bin`, CALLS: log, FAKE_INDEXED: '1', ...extraEnv },
    })
    const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []
    return { status: result.status, out: result.stdout.trim(), calls: calls.filter(c => !c.startsWith('sleep')) }
}

const OPEN = 'open help:openbook=MarkupEditor%20Help'

describe('reload-help.sh', () => {
    it('restarts helpd, opens the book once, then restarts helpd again without reopening it', () => {
        const r = run()
        expect(r.status).toBe(0)
        expect(r.calls).toEqual(['killall helpd', 'killall Tips', OPEN, 'killall helpd', 'killall Tips'])
    })

    it('says what it will do before it does it and what to do afterward', () => {
        const lines = run().out.split('\n')
        expect(lines[0]).toContain('requires restarting helpd')
        expect(lines[0]).toContain('times out after 60 seconds')
        expect(lines[lines.length - 1]).toContain('Open Help again from the app')
    })

    it('does nothing when MarkupEditor is not running', () => {
        const r = run({ FAKE_NO_APP: '1' })
        expect(r.status).not.toBe(0)
        expect(r.out).toContain('MarkupEditor')
        expect(r.calls).toEqual([])
    })

    it('stops before the second restart when helpd never starts', () => {
        const r = run({ FAKE_NO_HELPD: '1' })
        expect(r.status).not.toBe(0)
        expect(r.out).toContain('helpd')
        expect(r.calls).toEqual(['killall helpd', 'killall Tips', OPEN])
    })

    it('carries on when killall finds nothing to kill', () => {
        const r = run({ FAKE_KILLALL_FAILS: '1' })
        expect(r.status).toBe(0)
        expect(r.calls.filter(c => c === OPEN)).toHaveLength(1)
    })

    it('retries an open that fails because the process it was aimed at is gone', () => {
        const r = run({ FAKE_OPEN_FAILS: '2' })
        expect(r.status).toBe(0)
        expect(r.calls.filter(c => c === OPEN)).toHaveLength(3)
    })

    it('gives up when open keeps failing', () => {
        const r = run({ FAKE_OPEN_FAILS: '99' })
        expect(r.status).not.toBe(0)
        expect(r.out).toContain('open')
    })

    it('waits for Tips to exit before opening the book', () => {
        const r = run({ FAKE_TIPS_STAYS: '1' })
        expect(r.status).not.toBe(0)
        expect(r.out).toContain('Tips')
        expect(r.calls).toEqual(['killall helpd', 'killall Tips'])
    })

    it('asks the log about the helpd it started, not an earlier one', () => {
        run()
        const asked = fs.readFileSync(`${log}.log`, 'utf8')
        expect(asked).toContain('processIdentifier == 123')
        expect(asked).toContain('deleted outdated cached index')
    })

    it('goes on without waiting out the limit once helpd reports it is indexed', () => {
        const r = run()
        expect(r.out).not.toContain('did not report')
        expect(fs.readFileSync(`${log}.log`, 'utf8').trim().split('\n')).toHaveLength(1)
    })

    it('says so and goes on when helpd never reports it is indexed', () => {
        const r = run({ FAKE_INDEXED: '' })
        expect(r.status).toBe(0)
        expect(r.out).toContain('did not report')
        expect(r.calls.slice(-2)).toEqual(['killall helpd', 'killall Tips'])
    })
})
