import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { run, resolveOptions } from '../src/cli.js'
import { sourceHash } from '../src/sourcehash.js'

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')
const FAKE_MARKUP = path.join(FIXTURES, 'markup')
const FAKE_HIUTIL = path.join(FIXTURES, 'hiutil')
const REAL_REPO = path.resolve(FIXTURES, '..', '..', '..', '..')

let repo, home, out, hiutilLog, output, killed

beforeEach(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'helpbook-repo-'))
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'helpbook-home-'))
    hiutilLog = path.join(home, 'hiutil.log')
    process.env.FAKE_HIUTIL_LOG = hiutilLog
    out = path.join(repo, 'build/help')
    output = { log: [], error: [] }
    killed = []
    write('help/book/template/page.html', '<html><head><meta name="AppleTitle" content="MarkupEditor Help"><title>{{title}}</title></head><body><p>{{appVersion}}</p>{{content}}</body></html>')
    write('help/book/template/style.css', 'body {}')
    write('help/book/template/sidebar.js', '//')
    write('help/book/template/logo.svg', 'svg')
    write('help/book/content/index.md', '---\ntitle: Start\norder: 1\n---\n# Start\n')
    write('help/book/content/guide/_section.md', '---\ntitle: Guide\norder: 1\n---\n')
    write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n# A\n\ntext\n')
    write('help/scripts/src/x.js', 'code')
    write('help/scripts/test/t.test.js', 'test')
    write('help/scripts/node_modules/m/i.js', 'mod')
    write('elsewhere/file.txt', 'other')
})

afterEach(() => {
    fs.rmSync(repo, { recursive: true, force: true })
    fs.rmSync(home, { recursive: true, force: true })
    delete process.env.FAKE_HIUTIL_LOG
    delete process.env.FAKE_MARKUP_EXPIRED
    delete process.env.FAKE_HIUTIL_STDERR
    delete process.env.FAKE_HIUTIL_FAIL
})

function write(rel, text, base = repo) {
    const file = path.join(base, rel)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
}

const fixedNow = () => new Date(2026, 11, 4, 9, 8, 7)

function exec(args = [], extra = {}) {
    const deps = {
        repoRoot: repo, now: fixedNow, home, hiutil: FAKE_HIUTIL, nodeVersion: '24.21.0',
        pathEnv: '', log: l => output.log.push(l), error: l => output.error.push(l),
        kill: names => killed.push(...names), ...extra,
    }
    return run(['--markup', FAKE_MARKUP, ...args], deps)
}

const bundle = () => path.join(out, 'MarkupEditor.help')
const lproj = () => path.join(bundle(), 'Contents/Resources/en.lproj')
const plist = () => fs.readFileSync(path.join(bundle(), 'Contents/Info.plist'), 'utf8')
const plistValue = key => new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(plist())?.[1]

describe('defaults', () => {
    it('resolve against the repository root, not the working directory', () => {
        const o = resolveOptions([], { pathEnv: '' })
        expect(o.source).toBe(path.join(REAL_REPO, 'help/book'))
        expect(o.out).toBe(path.join(REAL_REPO, 'build/help'))
        expect(o.markup).toBe('/usr/local/bin/markup')
    })

    it('take markup from PATH when it is there', () => {
        expect(resolveOptions([], { pathEnv: `/nope:${FIXTURES}` }).markup).toBe(FAKE_MARKUP)
    })

    it('resolve relative options against the repository root', () => {
        expect(resolveOptions(['--out', 'x/y'], { pathEnv: '' }).out).toBe(path.join(REAL_REPO, 'x/y'))
    })
})

describe('bundle', () => {
    it('has Info.plist and en.lproj with pages, assets and the index', () => {
        expect(exec()).toBe(0)
        for (const rel of ['Contents/Info.plist', 'Contents/Resources/en.lproj/index.html',
            'Contents/Resources/en.lproj/guide/a.html', 'Contents/Resources/en.lproj/toc.js',
            'Contents/Resources/en.lproj/css/style.css', 'Contents/Resources/en.lproj/MarkupEditor.cshelpindex']) {
            expect(fs.existsSync(path.join(bundle(), rel)), rel).toBe(true)
        }
    })

    it('has the Help keys, the source hash and the markup version', () => {
        exec()
        expect(plistValue('CFBundleIdentifier')).toBe('com.stevengharris.MarkupEditorApp.help')
        expect(plistValue('CFBundleName')).toBe('MarkupEditor Help')
        expect(plistValue('CFBundlePackageType')).toBe('BNDL')
        expect(plistValue('CFBundleSignature')).toBe('hbwr')
        expect(plistValue('CFBundleDevelopmentRegion')).toBe('en')
        expect(plistValue('HPDBookAccessPath')).toBe('index.html')
        expect(plistValue('HPDBookIndexPath')).toBe('MarkupEditor.cshelpindex')
        expect(plistValue('HPDBookTitle')).toBe('MarkupEditor Help')
        expect(plistValue('HPDBookType')).toBe('3')
        expect(plistValue('HPDBookKBProduct')).toBe('MarkupEditor')
        expect(plistValue('MEBookSourceHash')).toBe(sourceHash(repo, path.join(repo, 'help/book')))
        expect(plistValue('MEBookMarkupVersion')).toBe('9.9.9 (1) — Test')
    })

    it('uses the clock date as both versions and shows the app version on the front page', () => {
        exec()
        expect(plistValue('CFBundleVersion')).toBe('20261204')
        expect(plistValue('CFBundleShortVersionString')).toBe('20261204')
        const index = fs.readFileSync(path.join(lproj(), 'index.html'), 'utf8')
        expect(index).toContain('9.9.9 (1) — Test')
        expect(index).not.toContain('20261204')
    })

    it('leaves the Development mark off the front page and keeps it in the record', () => {
        process.env.FAKE_MARKUP_VERSION = '9.9.9 (1) Development'
        try {
            exec()
        } finally {
            delete process.env.FAKE_MARKUP_VERSION
        }
        const index = fs.readFileSync(path.join(lproj(), 'index.html'), 'utf8')
        expect(index).toContain('9.9.9 (1)')
        expect(index).not.toContain('Development')
        expect(plistValue('MEBookMarkupVersion')).toBe('9.9.9 (1) Development')
    })

    it('appends .N with --revision', () => {
        exec(['--revision', '2'])
        expect(plistValue('CFBundleVersion')).toBe('20261204.2')
        expect(plistValue('CFBundleShortVersionString')).toBe('20261204.2')
    })

    it('runs hiutil on the pages with the recorded arguments', () => {
        exec()
        const args = JSON.parse(fs.readFileSync(hiutilLog, 'utf8').trim())
        expect(args).toEqual(['-I', 'corespotlight', '-Caf', path.join(lproj(), 'MarkupEditor.cshelpindex'), lproj(), '-vv'])
    })

    it('shows new text after an edit and a version change', () => {
        exec()
        write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n# A\n\nnew words\n')
        exec(['--revision', '2'])
        expect(fs.readFileSync(path.join(lproj(), 'guide/a.html'), 'utf8')).toContain('new words')
        expect(plistValue('CFBundleVersion')).toBe('20261204.2')
    })

    it('succeeds on a second run over existing output and writes nothing beside the sources', () => {
        exec()
        const before = fs.readdirSync(path.join(repo, 'help/book'), { recursive: true }).sort()
        expect(exec()).toBe(0)
        expect(fs.readdirSync(path.join(repo, 'help/book'), { recursive: true }).sort()).toEqual(before)
    })

    it('removes files from an earlier build that are no longer in the book', () => {
        exec()
        write('stale.html', 'old', lproj())
        exec()
        expect(fs.existsSync(path.join(lproj(), 'stale.html'))).toBe(false)
    })
})

describe('source hash', () => {
    const hash = () => sourceHash(repo, path.join(repo, 'help/book'))

    it('is one SHA-256 over length-prefixed keys and bytes in bytewise key order', () => {
        const h = crypto.createHash('sha256')
        const files = {
            'help/book/content/guide/_section.md': fs.readFileSync(path.join(repo, 'help/book/content/guide/_section.md')),
            'help/book/content/guide/a.md': fs.readFileSync(path.join(repo, 'help/book/content/guide/a.md')),
            'help/book/content/index.md': fs.readFileSync(path.join(repo, 'help/book/content/index.md')),
            'help/book/template/logo.svg': fs.readFileSync(path.join(repo, 'help/book/template/logo.svg')),
            'help/book/template/page.html': fs.readFileSync(path.join(repo, 'help/book/template/page.html')),
            'help/book/template/sidebar.js': fs.readFileSync(path.join(repo, 'help/book/template/sidebar.js')),
            'help/book/template/style.css': fs.readFileSync(path.join(repo, 'help/book/template/style.css')),
            'help/scripts/src/x.js': Buffer.from('code'),
        }
        const len = n => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b }
        for (const key of Object.keys(files).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))) {
            h.update(len(Buffer.byteLength(key))).update(key).update(len(files[key].length)).update(files[key])
        }
        expect(hash()).toBe(h.digest('hex'))
    })

    it('changes after a page edit and after a build-code edit', () => {
        const before = hash()
        write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\nchanged')
        const afterPage = hash()
        expect(afterPage).not.toBe(before)
        write('help/scripts/src/x.js', 'changed code')
        expect(hash()).not.toBe(afterPage)
    })

    it('does not change after edits outside the source, to tests, node_modules, dot files or the shell scripts', () => {
        const before = hash()
        write('elsewhere/file.txt', 'changed')
        write('help/book/.DS_Store', 'junk')
        write('help/scripts/test/t.test.js', 'changed')
        write('help/scripts/node_modules/m/i.js', 'changed')
        write('help/scripts/.hidden', 'junk')
        write('help/scripts/copy-book.sh', 'changed')
        write('help/scripts/shortcut-build.sh', 'changed')
        write('help/scripts/reload-help.sh', 'changed')
        write('help/scripts/default.profraw', 'coverage')
        write('help/book/content/guide/default.profraw', 'coverage')
        expect(hash()).toBe(before)
    })

    it('depends on a file renamed, not only on its bytes', () => {
        const before = hash()
        fs.renameSync(path.join(repo, 'help/scripts/src/x.js'), path.join(repo, 'help/scripts/src/y.js'))
        expect(hash()).not.toBe(before)
    })

    it('is printed by --print-source-hash with no markup or hiutil present', () => {
        const code = run(['--print-source-hash'], {
            repoRoot: repo, pathEnv: '', hiutil: '/nonexistent/hiutil', nodeVersion: '1.0.0',
            log: l => output.log.push(l), error: l => output.error.push(l),
        })
        expect(code).toBe(0)
        expect(output.log).toEqual([hash()])
    })
})

describe('exit codes', () => {
    it('is 1 for a bad link and names the file and line', () => {
        write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n[x](gone.md)\n')
        expect(exec()).toBe(1)
        expect(output.error.join('\n')).toMatch(/content\/guide\/a\.md:5/)
    })

    it('is 1 for a folder named build or scripts', () => {
        write('help/book/content/scripts/_section.md', '---\ntitle: S\norder: 2\n---\n')
        expect(exec()).toBe(1)
        expect(output.error.join('\n')).toMatch(/scripts/)
    })

    it('is 1 for a missing image and for a missing heading link', () => {
        write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n![x](no.png)\n')
        expect(exec()).toBe(1)
        write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n[x](#no)\n')
        expect(exec()).toBe(1)
    })

    it('is 2 when markup is missing', () => {
        expect(run(['--markup', '/nonexistent/markup'], {
            repoRoot: repo, now: fixedNow, home, hiutil: FAKE_HIUTIL, nodeVersion: '24.21.0',
            log: () => {}, error: l => output.error.push(l),
        })).toBe(2)
        expect(output.error.join('\n')).toMatch(/markup/)
    })

    it('is 2 when hiutil is missing', () => {
        expect(exec([], { hiutil: '/nonexistent/hiutil' })).toBe(2)
        expect(output.error.join('\n')).toMatch(/hiutil/)
    })

    it.each(['23.9.0', '24.14.9', '25.0.0'])('is 2 for Node %s', (nodeVersion) => {
        expect(exec([], { nodeVersion })).toBe(2)
        expect(output.error.join('\n')).toMatch(/Node/)
    })

    it.each(['24.15.0', '24.99.1'])('accepts Node %s', (nodeVersion) => {
        expect(exec([], { nodeVersion })).toBe(0)
    })

    it('is 2 when markup reports an expired evaluation', () => {
        process.env.FAKE_MARKUP_EXPIRED = '1'
        expect(exec()).toBe(2)
        expect(output.error.join('\n')).toMatch(/expired/)
    })

    it('is 2 for an unknown option', () => {
        expect(exec(['--bogus'])).toBe(2)
    })
})

describe('--shortcut', () => {
    it.each([
        [0, []],
        [1, ['--bogus-never']],
    ])('prints exit=%i last and returns 0', (n) => {
        if (n === 1) write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n[x](gone.md)\n')
        expect(exec(['--shortcut'])).toBe(0)
        expect(output.log.at(-1)).toBe(`exit=${n}`)
    })

    it('prints exit=2 when a prerequisite is missing', () => {
        expect(exec(['--shortcut'], { hiutil: '/nonexistent/hiutil' })).toBe(0)
        expect(output.log.at(-1)).toBe('exit=2')
    })

    it('includes the error message before the exit line', () => {
        write('help/book/content/guide/a.md', '---\ntitle: A\norder: 1\n---\n[x](gone.md)\n')
        exec(['--shortcut'])
        expect(output.log.join('\n')).toMatch(/a\.md:5/)
    })
})

describe('--flush', () => {
    const dirs = ['Library/Caches/com.apple.helpd', 'Library/Caches/com.apple.tipsd',
        'Library/HTTPStorages/com.apple.helpd', 'Library/HTTPStorages/com.apple.tipsd']

    it('deletes the four cache folders and ends helpd, tipsd and Tips', () => {
        for (const d of dirs) write('x', 'x', path.join(home, d))
        write('x', 'x', path.join(home, 'Library/Caches/other'))
        expect(exec(['--flush'])).toBe(0)
        for (const d of dirs) expect(fs.existsSync(path.join(home, d)), d).toBe(false)
        expect(fs.existsSync(path.join(home, 'Library/Caches/other'))).toBe(true)
        expect(killed).toEqual(['helpd', 'tipsd', 'Tips'])
    })

    it('does nothing to the caches without the flag', () => {
        write('x', 'x', path.join(home, dirs[0]))
        exec()
        expect(fs.existsSync(path.join(home, dirs[0]))).toBe(true)
        expect(killed).toEqual([])
    })
})

describe('--dev', () => {
    const cache = () => path.join(home, 'Library/Caches/com.apple.helpd')

    it('gives the book a unique identifier from the build time and keeps name and title', () => {
        exec(['--dev'])
        expect(plistValue('CFBundleIdentifier')).toBe('com.stevengharris.MarkupEditorApp.help.dev20261204090807')
        expect(plistValue('CFBundleName')).toBe('MarkupEditor Help')
        expect(plistValue('HPDBookTitle')).toBe('MarkupEditor Help')
    })

    it('keeps the source hash the same as a build without --dev', () => {
        exec()
        const plain = plistValue('MEBookSourceHash')
        exec(['--dev'])
        expect(plistValue('MEBookSourceHash')).toBe(plain)
    })

    it('removes older dev entries from the helpd cache and stops no process', () => {
        write('x', 'x', path.join(cache(), 'Generated/com.stevengharris.MarkupEditorApp.help.dev20260101000000*0.9.15'))
        write('x', 'x', path.join(cache(), 'Generated/com.apple.other*1'))
        write('x', 'x', path.join(cache(), 'com.stevengharris.MarkupEditorApp.help'))
        exec(['--dev'])
        expect(fs.existsSync(path.join(cache(), 'Generated/com.stevengharris.MarkupEditorApp.help.dev20260101000000*0.9.15'))).toBe(false)
        expect(fs.existsSync(path.join(cache(), 'Generated/com.apple.other*1'))).toBe(true)
        expect(fs.existsSync(path.join(cache(), 'com.stevengharris.MarkupEditorApp.help'))).toBe(true)
        expect(killed).toEqual([])
    })

    it('does not use a dev identifier without the flag', () => {
        exec()
        expect(plistValue('CFBundleIdentifier')).not.toMatch(/dev/)
    })
})

describe('unexpected failures', () => {
    it('map a missing source to exit 1 with a message', () => {
        expect(exec(['--source', '/nonexistent/help'])).toBe(1)
        expect(output.error.join('\n')).toMatch(/nonexistent/)
    })

    it('still print exit=1 last under --shortcut', () => {
        expect(exec(['--source', '/nonexistent/help', '--shortcut'])).toBe(0)
        expect(output.log.at(-1)).toBe('exit=1')
    })

    it('map a missing template to exit 1', () => {
        fs.rmSync(path.join(repo, 'help/book/template/page.html'))
        expect(exec()).toBe(1)
    })

    it('map --print-source-hash on a missing source to exit 1', () => {
        expect(exec(['--print-source-hash', '--source', '/nonexistent/help'])).toBe(1)
    })
})

describe('hiutil problems', () => {
    it('is exit 1 when hiutil reports a skipped page on standard error, even with status 0', () => {
        process.env.FAKE_HIUTIL_STDERR = 'a.html -- ROBOTS meta tag says we should only index anchors'
        expect(exec()).toBe(1)
        expect(output.error.join('\n')).toMatch(/ROBOTS/)
    })

    it('leaves no bundle behind when hiutil fails', () => {
        process.env.FAKE_HIUTIL_FAIL = '1'
        expect(exec()).toBe(1)
        expect(fs.existsSync(bundle())).toBe(false)
    })

    it('leaves no bundle behind when hiutil reports a skipped page', () => {
        process.env.FAKE_HIUTIL_STDERR = 'skipped'
        exec()
        expect(fs.existsSync(bundle())).toBe(false)
    })

    it('removes an earlier bundle when the new build fails', () => {
        exec()
        process.env.FAKE_HIUTIL_FAIL = '1'
        exec()
        expect(fs.existsSync(bundle())).toBe(false)
    })
})

describe('page meta tags', () => {
    it('are right in the real template', () => {
        write('content/guide/a.md', fs.readFileSync(path.join(repo, 'help/book/content/guide/a.md'), 'utf8'), path.join(repo, 'help/book'))
        fs.cpSync(path.join(REAL_REPO, 'help/book/template'), path.join(repo, 'help/book/template'), { recursive: true })
        expect(exec()).toBe(0)
    })

    it('fail the build when the template has no AppleTitle', () => {
        write('help/book/template/page.html', '<html><head><title>{{title}}</title></head><body>{{content}}</body></html>')
        expect(exec()).toBe(1)
        expect(output.error.join('\n')).toMatch(/template\/page\.html.*AppleTitle/)
    })

    it('fail the build when AppleTitle is not the book title', () => {
        write('help/book/template/page.html', '<html><head><meta name="AppleTitle" content="Other"></head><body>{{content}}</body></html>')
        expect(exec()).toBe(1)
    })

    it('fail the build when the template has a robots meta tag', () => {
        write('help/book/template/page.html', '<html><head><meta name="AppleTitle" content="MarkupEditor Help"><meta name="robots" content="anchors"></head><body>{{content}}</body></html>')
        expect(exec()).toBe(1)
        expect(output.error.join('\n')).toMatch(/robots/)
    })
})
