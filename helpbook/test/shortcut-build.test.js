import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shortcut-build.sh')

let tmp, home, repo, page

beforeEach(() => {
    tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'shortcutbuild-')))
    home = path.join(tmp, 'home')
    repo = path.join(tmp, 'repo')
    fs.mkdirSync(home)
    fs.mkdirSync(path.join(repo, 'docs/help/content/guide'), { recursive: true })
    fs.mkdirSync(path.join(repo, 'helpbook'))
    fs.writeFileSync(path.join(repo, 'package.json'), '{}')
    fs.writeFileSync(path.join(repo, 'helpbook/build.mjs'), '')
    page = path.join(repo, 'docs/help/content/guide/a.md')
    fs.writeFileSync(page, '# A')
})

afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }))

// A stand-in node that reports which installed version ran, its arguments and where it ran from.
function installNode(version) {
    const bin = path.join(home, '.nvm/versions/node', version, 'bin')
    fs.mkdirSync(bin, { recursive: true })
    const node = path.join(bin, 'node')
    fs.writeFileSync(node, `#!/bin/sh\necho "node ${version} $*"\nfor a in "$@"; do echo "ARG:$a"; done\n[ -n "$FAKE_STDERR" ] && echo "$FAKE_STDERR" >&2\n[ -n "$FAKE_BUILD_LAST" ] && echo "$FAKE_BUILD_LAST"\nexit "\${FAKE_EXIT:-0}"\n`)
    fs.chmodSync(node, 0o755)
}

function run(args, extraEnv = {}, cwd = tmp) {
    const result = spawnSync('/bin/sh', [SCRIPT, ...args], {
        encoding: 'utf8', cwd, env: { HOME: home, PATH: '/usr/bin:/bin', ...extraEnv },
    })
    const lines = result.stdout.trim().split('\n')
    return { status: result.status, lines, last: lines[lines.length - 1], out: result.stdout }
}

describe('node selection', () => {
    it('uses the highest installed version from 24.15 up to 25', () => {
        for (const v of ['v20.11.0', 'v24.0.0', 'v24.14.9', 'v24.21.0', 'v25.20.0']) installNode(v)
        const r = run([page])
        expect(r.status).toBe(0)
        expect(r.out).toContain(`node v24.21.0 ${repo}/helpbook/build.mjs --shortcut`)
    })

    it('takes the highest of two qualifying versions however they sort as text', () => {
        for (const v of ['v24.19.0', 'v24.21.0']) installNode(v)
        expect(run([page]).out).toContain('node v24.21.0 ')
    })

    it('accepts v24.15.0 and rejects v24.14.9', () => {
        installNode('v24.14.9')
        expect(run([page]).last).toBe('exit=2')
        installNode('v24.15.0')
        expect(run([page]).out).toContain('node v24.15.0 ')
    })

    it('finds node when HOME contains a space', () => {
        const spaced = path.join(tmp, 'my home')
        fs.renameSync(home, spaced)
        home = spaced
        installNode('v24.21.0')
        expect(run([page]).out).toContain('node v24.21.0 ')
    })

    it('sorts versions as numbers, so v24.100.0 beats v24.21.0', () => {
        for (const v of ['v24.21.0', 'v24.100.0']) installNode(v)
        expect(run([page]).out).toContain('node v24.100.0 ')
    })

    it('stops with a message when only v24.0.0 is installed', () => {
        installNode('v24.0.0')
        const r = run([page])
        expect(r.status).toBe(0)
        expect(r.lines.length).toBeGreaterThan(1)
        expect(r.out).not.toContain('node v24.0.0')
        expect(r.last).toBe('exit=2')
    })

    it('stops with a message when only v25 is installed', () => {
        installNode('v25.20.0')
        const r = run([page])
        expect(r.status).toBe(0)
        expect(r.lines.length).toBeGreaterThan(1)
        expect(r.last).toBe('exit=2')
    })

    it('stops with a message when no node is installed', () => {
        const r = run([page])
        expect(r.status).toBe(0)
        expect(r.last).toBe('exit=2')
    })
})

describe('input', () => {
    beforeEach(() => installNode('v24.21.0'))

    it('says to save the page first when there is no argument', () => {
        const r = run([])
        expect(r.status).toBe(0)
        expect(r.out.toLowerCase()).toContain('save')
        expect(r.last).toBe('exit=2')
    })

    it('stops when the page is not inside a repository with docs/help and package.json', () => {
        const stray = path.join(tmp, 'stray.md')
        fs.writeFileSync(stray, '# S')
        const r = run([stray])
        expect(r.status).toBe(0)
        expect(r.last).toBe('exit=2')
    })

    it('finds the repository from a page directly in its root', () => {
        const top = path.join(repo, 'top.md')
        fs.writeFileSync(top, '# T')
        expect(run([top]).out).toContain(`${repo}/helpbook/build.mjs`)
    })

    it('finds the repository from a relative page path', () => {
        expect(run(['content/guide/a.md'], {}, path.join(repo, 'docs/help')).out).toContain(`${repo}/helpbook/build.mjs`)
    })

    it('walks past a folder that has a package.json but no docs/help', () => {
        fs.mkdirSync(path.join(repo, 'docs/help/content/pkg'))
        fs.writeFileSync(path.join(repo, 'docs/help/content/pkg/package.json'), '{}')
        const nested = path.join(repo, 'docs/help/content/pkg/n.md')
        fs.writeFileSync(nested, '# N')
        expect(run([nested]).out).toContain(`${repo}/helpbook/build.mjs`)
    })

    it('does not accept a folder that has docs/help but no package.json', () => {
        fs.rmSync(path.join(repo, 'package.json'))
        expect(run([page]).last).toBe('exit=2')
    })

    it('finds the repository from a page nested at any depth', () => {
        expect(run([page]).out).toContain(`${repo}/helpbook/build.mjs`)
    })
})

describe('build result', () => {
    beforeEach(() => installNode('v24.21.0'))

    it('ends with exit=0 after a good build and exits 0', () => {
        const r = run([page], { FAKE_BUILD_LAST: 'exit=0' })
        expect(r.status).toBe(0)
        expect(r.last).toBe('exit=0')
    })

    it('ends with exit=1 after a broken page and still exits 0', () => {
        const r = run([page], { FAKE_BUILD_LAST: 'exit=1' })
        expect(r.status).toBe(0)
        expect(r.last).toBe('exit=1')
    })

    it('ends with exit=<code> and shows stderr when node itself fails, and still exits 0', () => {
        const r = run([page], { FAKE_EXIT: '1', FAKE_STDERR: 'Cannot find package markupeditor-plugin-kit' })
        expect(r.status).toBe(0)
        expect(r.out).toContain('Cannot find package markupeditor-plugin-kit')
        expect(r.last).toBe('exit=1')
    })

    it('keeps the code node failed with', () => {
        expect(run([page], { FAKE_EXIT: '7' }).last).toBe('exit=7')
    })
})

describe('arguments', () => {
    beforeEach(() => installNode('v24.21.0'))

    it('gives build.mjs only --shortcut when nothing follows the page', () => {
        expect(run([page]).out).toContain(`build.mjs --shortcut\n`)
    })

    it('passes arguments after the page on to build.mjs', () => {
        expect(run([page, 'two words']).out).toContain('ARG:two words')
        expect(run([page, '--flush']).out).toContain('build.mjs --shortcut --flush')
        expect(run([page, '--revision', '3']).out).toContain('build.mjs --shortcut --revision 3')
    })
})
