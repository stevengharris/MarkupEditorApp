import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOOK_NAME, ENTRY_PAGE } from './book.js'
import { BOOK_ID, dropDevBooks, flushCaches, killProcesses } from './caches.js'
import { BookError, PrerequisiteError } from './errors.js'
import { infoPlist } from './plist.js'
import { buildPages } from './render.js'
import { sourceHash } from './sourcehash.js'

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const FALLBACK_MARKUP = '/usr/local/bin/markup'
const HIUTIL = '/usr/bin/hiutil'
const INDEX_NAME = 'MarkupEditor.cshelpindex'

const pad = (n, width = 2) => String(n).padStart(width, '0')
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
const timestamp = d => `${stamp(d)}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`

class UsageError extends PrerequisiteError {}

function findOnPath(name, pathEnv) {
    for (const dir of (pathEnv ?? '').split(path.delimiter).filter(Boolean)) {
        const candidate = path.join(dir, name)
        if (fs.existsSync(candidate)) return candidate
    }
    return null
}

// Parses the command line. Relative paths are taken from the repository root.
export function resolveOptions(argv, deps = {}) {
    const root = deps.repoRoot ?? REPO_ROOT
    const options = {
        source: path.join(root, 'help/book'), out: path.join(root, 'build/help'), markup: null,
        revision: null, flush: false, dev: false, shortcut: false, printSourceHash: false,
    }
    const resolve = p => path.resolve(root, p)
    const value = (i, flag) => {
        if (i >= argv.length) throw new UsageError(`${flag} needs a value`)
        return argv[i]
    }
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        if (arg === '--source') options.source = resolve(value(++i, arg))
        else if (arg === '--out') options.out = resolve(value(++i, arg))
        else if (arg === '--markup') options.markup = resolve(value(++i, arg))
        else if (arg === '--revision') {
            const n = value(++i, arg)
            if (!/^[1-9]\d*$/.test(n)) throw new UsageError(`--revision must be a positive integer, not ${n}`)
            options.revision = Number(n)
        } else if (arg === '--flush') options.flush = true
        else if (arg === '--dev') options.dev = true
        else if (arg === '--shortcut') options.shortcut = true
        else if (arg === '--print-source-hash') options.printSourceHash = true
        else throw new UsageError(`unknown option ${arg}`)
    }
    options.markup ??= findOnPath('markup', deps.pathEnv ?? process.env.PATH) ?? FALLBACK_MARKUP
    return options
}

// The engines range ^24.15.0.
function nodeInRange(version) {
    const [major, minor] = version.split('.').map(Number)
    return major === 24 && minor >= 15
}

function checkPrerequisites(options, deps) {
    if (!nodeInRange(deps.nodeVersion)) throw new PrerequisiteError(`Node ${deps.nodeVersion} is outside ^24.15.0`)
    if (!fs.existsSync(options.markup)) throw new PrerequisiteError(`markup not found at ${options.markup}`)
    if (!fs.existsSync(deps.hiutil)) throw new PrerequisiteError(`hiutil not found at ${deps.hiutil}`)
}

function markupVersion(markup) {
    try {
        return execFileSync(markup, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
        throw new PrerequisiteError(`${markup} did not report its version`)
    }
}

function writeBundle(options, files, plist) {
    const bundle = path.join(options.out, 'MarkupEditor.help')
    const lproj = path.join(bundle, 'Contents/Resources/en.lproj')
    fs.rmSync(bundle, { recursive: true, force: true })
    fs.mkdirSync(lproj, { recursive: true })
    fs.writeFileSync(path.join(bundle, 'Contents/Info.plist'), plist)
    for (const [rel, content] of files) {
        const target = path.join(lproj, rel)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.writeFileSync(target, content)
    }
    return lproj
}

// hiutil -vv prints nothing for a page it indexes, and reports one it skips on standard error
// while still exiting 0, so any output at all is an error.
function buildIndex(hiutil, lproj) {
    const index = path.join(lproj, INDEX_NAME)
    const result = spawnSync(hiutil, ['-I', 'corespotlight', '-Caf', index, lproj, '-vv'], { encoding: 'utf8' })
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
    if (result.error || result.status !== 0 || output) {
        throw new BookError(INDEX_NAME, 0, `hiutil: ${output || result.error?.message || `exit ${result.status}`}`)
    }
}

// The book is made by a Debug build's markup, which calls itself a development build. The book
// ships in the release built from the same source, so its pages leave that off.
const shownVersion = version => version.replace(/ Development$/, '')

function build(options, deps) {
    checkPrerequisites(options, deps)
    const now = deps.now()
    const version = `${stamp(now)}${options.revision ? `.${options.revision}` : ''}`
    const markupVer = markupVersion(options.markup)
    const { files } = buildPages({ sourceDir: options.source, markup: options.markup, appVersion: shownVersion(markupVer) })
    const plist = infoPlist({
        CFBundleDevelopmentRegion: 'en',
        CFBundleIdentifier: options.dev ? `${BOOK_ID}.dev${timestamp(now)}` : BOOK_ID,
        CFBundleInfoDictionaryVersion: '6.0',
        CFBundleName: BOOK_NAME,
        CFBundlePackageType: 'BNDL',
        CFBundleShortVersionString: version,
        CFBundleSignature: 'hbwr',
        CFBundleVersion: version,
        HPDBookAccessPath: ENTRY_PAGE,
        HPDBookIndexPath: INDEX_NAME,
        HPDBookKBProduct: 'MarkupEditor',
        HPDBookTitle: BOOK_NAME,
        HPDBookType: '3',
        MEBookMarkupVersion: markupVer,
        MEBookSourceHash: sourceHash(deps.repoRoot, options.source),
    })
    const bundle = path.join(options.out, 'MarkupEditor.help')
    try {
        buildIndex(deps.hiutil, writeBundle(options, files, plist))
    } catch (error) {
        fs.rmSync(bundle, { recursive: true, force: true })
        throw error
    }
    if (options.dev) dropDevBooks(deps.home)
    if (options.flush) flushCaches(deps.home, deps.kill)
}

// Returns the exit status: 0 success, 1 a problem in the book, 2 a missing prerequisite or bad usage.
// With --shortcut it always returns 0 and prints exit=<n> last.
export function run(argv, overrides = {}) {
    const deps = {
        repoRoot: REPO_ROOT, now: () => new Date(), home: os.homedir(), hiutil: HIUTIL,
        nodeVersion: process.versions.node, pathEnv: process.env.PATH,
        log: line => console.log(line), error: line => console.error(line), kill: killProcesses, ...overrides,
    }
    let code = 0
    let shortcut = argv.includes('--shortcut')
    try {
        const options = resolveOptions(argv, deps)
        shortcut = options.shortcut
        if (options.printSourceHash) {
            deps.log(sourceHash(deps.repoRoot, options.source))
            return 0
        }
        build(options, deps)
    } catch (error) {
        if (error instanceof PrerequisiteError) code = 2
        else code = 1
        ;(shortcut ? deps.log : deps.error)(error.message)
    }
    if (!shortcut) return code
    deps.log(`exit=${code}`)
    return 0
}
