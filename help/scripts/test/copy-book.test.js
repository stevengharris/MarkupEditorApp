import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const HELPBOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(HELPBOOK, '../..')
const SCRIPT = path.join(HELPBOOK, 'copy-book.sh')
const hasPlutil = fs.existsSync('/usr/bin/plutil')

let tmp, srcroot, target

// The script runs the real build.js --print-source-hash, so the temporary SRCROOT links to the
// real help and node_modules; only build/ is its own.
beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'copybook-'))
    srcroot = path.join(tmp, 'src')
    target = path.join(tmp, 'app')
    fs.mkdirSync(path.join(srcroot, 'build'), { recursive: true })
    fs.mkdirSync(path.join(target, 'Contents/Resources'), { recursive: true })
    for (const name of ['help', 'node_modules']) fs.symlinkSync(path.join(REPO, name), path.join(srcroot, name))
})

afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }))

const currentHash = () => spawnSync('node', [path.join(HELPBOOK, 'build.js'), '--print-source-hash'], { encoding: 'utf8' }).stdout.trim()

function makeBook({ hash = currentHash(), identifier = 'com.stevengharris.MarkupEditorApp.help' } = {}) {
    const contents = path.join(srcroot, 'build/help/MarkupEditor.help/Contents')
    fs.mkdirSync(contents, { recursive: true })
    const plist = path.join(contents, 'Info.plist')
    fs.writeFileSync(plist, '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict></dict></plist>\n')
    for (const [key, value] of [['MEBookSourceHash', hash], ['CFBundleIdentifier', identifier]]) {
        spawnSync('/usr/libexec/PlistBuddy', ['-c', `Add :${key} string ${value}`, plist])
    }
}

function copy(configuration) {
    const result = spawnSync('sh', [SCRIPT], {
        encoding: 'utf8',
        env: { ...process.env, SRCROOT: srcroot, TARGET_BUILD_DIR: target, UNLOCALIZED_RESOURCES_FOLDER_PATH: 'Contents/Resources', CONFIGURATION: configuration },
    })
    const copied = fs.existsSync(path.join(target, 'Contents/Resources/MarkupEditor.help'))
    return { status: result.status, copied, output: `${result.stdout}${result.stderr}` }
}

const STRICT = ['Release', 'Release-Eval', 'Release-Unlimited']

describe.skipIf(!hasPlutil)('copy-book.sh', () => {
    it.each(STRICT)('fails in %s when the book is missing', (configuration) => {
        const r = copy(configuration)
        expect(r.status).toBe(1)
        expect(r.output).toMatch(/error: Help book: .*missing/)
        expect(r.copied).toBe(false)
    })

    it('warns in Debug when the book is missing, copies nothing and passes', () => {
        const r = copy('Debug')
        expect(r.status).toBe(0)
        expect(r.output).toMatch(/warning: Help book: .*missing/)
        expect(r.copied).toBe(false)
    })

    it.each([...STRICT, 'Debug'])('copies a current book in %s', (configuration) => {
        makeBook()
        const r = copy(configuration)
        expect(r.status).toBe(0)
        expect(r.copied).toBe(true)
    })

    it.each(STRICT)('fails in %s for a stale book', (configuration) => {
        makeBook({ hash: '0000' })
        const r = copy(configuration)
        expect(r.status).toBe(1)
        expect(r.output).toMatch(/error: .*older than its source/)
        expect(r.copied).toBe(false)
    })

    it('warns in Debug for a stale book and still copies it', () => {
        makeBook({ hash: '0000' })
        const r = copy('Debug')
        expect(r.status).toBe(0)
        expect(r.output).toMatch(/warning: .*older than its source/)
        expect(r.copied).toBe(true)
    })

    it.each(STRICT)('fails in %s for a --dev book', (configuration) => {
        makeBook({ identifier: 'com.stevengharris.MarkupEditorApp.help.dev20261204090807' })
        const r = copy(configuration)
        expect(r.status).toBe(1)
        expect(r.output).toMatch(/--dev/)
    })

    it('copies a --dev book in Debug without a warning or an error', () => {
        makeBook({ identifier: 'com.stevengharris.MarkupEditorApp.help.dev20261204090807' })
        const r = copy('Debug')
        expect(r.status).toBe(0)
        expect(r.output).not.toMatch(/warning|error/)
        expect(fs.existsSync(path.join(target, 'Contents/Resources/MarkupEditor.help'))).toBe(true)
    })

    describe('when the source hash cannot be computed', () => {
        // build.js fails, as it does with a half-edited source file or a missing node_modules.
        beforeEach(() => {
            fs.rmSync(path.join(srcroot, 'help'))
            fs.mkdirSync(path.join(srcroot, 'help/scripts'), { recursive: true })
            fs.writeFileSync(path.join(srcroot, 'help/scripts/build.js'), 'process.exit(1)\n')
            makeBook({ hash: 'anything' })
        })

        it('warns in Debug, copies the book and passes', () => {
            const r = copy('Debug')
            expect(r.status).toBe(0)
            expect(r.output).toMatch(/warning: Help book: .*source hash/)
            expect(r.copied).toBe(true)
        })

        it.each(STRICT)('fails in %s with an error line', (configuration) => {
            const r = copy(configuration)
            expect(r.status).toBe(1)
            expect(r.output).toMatch(/error: Help book: .*source hash/)
            expect(r.copied).toBe(false)
        })
    })

    it('replaces an earlier copy and removes it when the book is gone', () => {
        makeBook()
        copy('Debug')
        fs.rmSync(path.join(srcroot, 'build/help'), { recursive: true })
        expect(copy('Debug').copied).toBe(false)
    })
})
