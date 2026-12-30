import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildPages } from '../src/render.js'

const FAKE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'markup')
let root, log

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'helpbook-'))
    log = path.join(root, '..', `argv-${path.basename(root)}.log`)
    process.env.FAKE_MARKUP_LOG = log
    write('template/page.html', '<html><head><meta name="AppleTitle" content="MarkupEditor Help"><title>{{title}}</title>' +
        '<link rel="stylesheet" href="{{root}}css/style.css"></head><body><nav><img src="{{root}}img/logo.svg"><p class="version">{{appVersion}}</p></nav><main>{{content}}</main></body></html>')
    write('template/style.css', 'body {}')
    write('template/sidebar.js', '// sidebar')
    write('template/logo.svg', 'svg')
    write('content/guide/_section.md', '---\ntitle: Guide\norder: 2\n---\n')
    write('content/other/_section.md', '---\ntitle: Other\norder: 10\n---\n')
    write('content/index.md', '---\ntitle: Start\norder: 1\n---\n# Start\n')
})

afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
    fs.rmSync(log, { force: true })
    delete process.env.FAKE_MARKUP_LOG
})

function write(rel, text) {
    const file = path.join(root, rel)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
}

const mkdir = rel => fs.mkdirSync(path.join(root, rel), { recursive: true })
const page = (title, order, body) => `---\ntitle: ${title}\norder: ${order}\n---\n${body}\n`
const build = (appVersion = '0.9.15 (20261209)') => buildPages({ sourceDir: root, markup: FAKE, appVersion })
const html = (files, name) => files.get(name).toString()

describe('buildPages: conversion', () => {
    it('exports each page to standard output with the fixed arguments', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        build()
        const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l))
        expect(calls).toHaveLength(2)
        expect(calls[0].slice(0, 7)).toEqual(['export', '--format', 'html', '--images', 'link', '--output', '-'])
        expect(calls.map(c => c[7])).toEqual(['content/index.md', 'content/guide/a.md'].map(p => path.join(root, p)))
    })

    it('runs markup in a directory outside the source and the repository, so its output files are not hashed', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        const cwdLog = path.join(root, '..', `cwd-${path.basename(root)}.log`)
        process.env.FAKE_MARKUP_CWD_LOG = cwdLog
        try {
            build()
            const cwd = fs.readFileSync(cwdLog, 'utf8').trim()
            expect(cwd).not.toBe(fs.realpathSync(process.cwd()))
            expect(cwd.startsWith(fs.realpathSync(root))).toBe(false)
        } finally {
            delete process.env.FAKE_MARKUP_CWD_LOG
            fs.rmSync(cwdLog, { force: true })
        }
    })

    it('writes nothing beside the source', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        const before = fs.readdirSync(root, { recursive: true }).sort()
        build()
        expect(fs.readdirSync(root, { recursive: true }).sort()).toEqual(before)
    })

    it('puts pages at their section path with .html', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        write('content/top.md', page('Top', 1, '# Top'))
        const { files } = build()
        expect(files.has('guide/a.html')).toBe(true)
        expect(files.has('top.html')).toBe(true)
        expect(files.has('index.html')).toBe(true)
    })

    it('gives identical page HTML on two runs', () => {
        write('content/guide/a.md', page('A', 1, '# A\n[x](b.md)'))
        write('content/guide/b.md', page('B', 2, '# B'))
        const one = build().files, two = build().files
        for (const [name, content] of one) expect(content.equals?.(two.get(name)) ?? content === two.get(name)).toBe(true)
    })
})

describe('buildPages: heading ids', () => {
    it('gives every h1 to h6 an id and numbers repeats', () => {
        write('content/guide/a.md', page('A', 1, '# Intro\n## Intro\n### What\'s new?\n###### Deep'))
        const out = html(build().files, 'guide/a.html')
        expect(out).toContain('<h1 id="intro">Intro</h1>')
        expect(out).toContain('<h2 id="intro-1">Intro</h2>')
        expect(out).toContain('<h3 id="whats-new">')
        expect(out).toContain('<h6 id="deep">')
    })
})

describe('buildPages: links', () => {
    it('rewrites a .md link to .html and keeps the fragment', () => {
        write('content/guide/a.md', page('A', 1, '[b](b.md)\n[part](b.md#part)'))
        write('content/guide/b.md', page('B', 2, '# Part'))
        const out = html(build().files, 'guide/a.html')
        expect(out).toContain('href="b.html"')
        expect(out).toContain('href="b.html#part"')
    })

    it('percent-encodes a page name with a space or non-ASCII character in the output href', () => {
        write('content/guide/a.md', page('A', 1, '[b](my%20page.md#part)\n[c](caf%C3%A9.md)'))
        write('content/guide/my page.md', page('B', 2, '# Part'))
        write('content/guide/café.md', page('C', 3, '# C'))
        const out = html(build().files, 'guide/a.html')
        expect(out).toContain('href="my%20page.html#part"')
        expect(out).toContain('href="caf%C3%A9.html"')
    })

    it('resolves a link across sections and leaves external links alone', () => {
        write('content/guide/a.md', page('A', 1, '[o](../other/o.md)\n[w](https://example.com/x.md)'))
        write('content/other/o.md', page('O', 1, '# O'))
        const out = html(build().files, 'guide/a.html')
        expect(out).toContain('href="../other/o.html"')
        expect(out).toContain('href="https://example.com/x.md"')
    })

    it('checks a link to a heading in the same page', () => {
        write('content/guide/a.md', page('A', 1, '# Top\n[up](#top)'))
        expect(() => build()).not.toThrow()
        write('content/guide/a.md', page('A', 1, '# Top\n[up](#nope)'))
        expect(() => build()).toThrow(/content\/guide\/a\.md:6/)
    })

    it('rejects a local link that is not a page, since it would not be in the bundle', () => {
        write('content/guide/a.md', page('A', 1, '[n](notes.txt)'))
        write('content/guide/notes.txt', 'x')
        expect(() => build()).toThrow(/content\/guide\/a\.md:5.*must point to a page.*notes\.txt/)
    })

    it('rejects a link to a folder and a link with a query', () => {
        write('content/guide/a.md', page('A', 1, '[d](sub)'))
        mkdir('content/guide/sub')
        expect(() => build()).toThrow(/a\.md:5.*must point to a page/)
        write('content/guide/a.md', page('A', 1, '[q](b.md?x=1)'))
        write('content/guide/b.md', page('B', 2, '# B'))
        expect(() => build()).toThrow(/a\.md:5.*must point to a page/)
    })

    it('treats an upper-case .MD suffix as a page link and rejects a case mismatch', () => {
        write('content/guide/a.md', page('A', 1, '[b](B.MD)'))
        write('content/guide/b.md', page('B', 2, '# B'))
        expect(() => build()).toThrow(/a\.md:5.*B\.MD/)
    })

    it('names the source file and line of a link to a missing page', () => {
        write('content/guide/a.md', page('A', 1, '# A\n\n[gone](missing.md)'))
        expect(() => build()).toThrow(/content\/guide\/a\.md:7.*missing\.md/)
    })

    it('names the source file and line of a link to a missing heading', () => {
        write('content/guide/a.md', page('A', 1, '[x](b.md#nope)'))
        write('content/guide/b.md', page('B', 2, '# Part'))
        expect(() => build()).toThrow(/content\/guide\/a\.md:5.*nope/)
    })

    it('finds the line of the second use of the same target', () => {
        write('content/guide/a.md', page('A', 1, '[x](b.md)\n\n[y](b.md#nope)'))
        write('content/guide/b.md', page('B', 2, '# Part'))
        expect(() => build()).toThrow(/content\/guide\/a\.md:7/)
    })
})

describe('buildPages: help anchors', () => {
    const withAnchor = (title, order, anchor, body = '# T') => `---\ntitle: ${title}\norder: ${order}\nhelpanchor: ${anchor}\n---\n${body}\n`

    it('writes a named anchor at the top of a page that has a helpanchor', () => {
        write('content/guide/a.md', withAnchor('A', 1, 'shortcuts'))
        const out = html(build().files, 'guide/a.html')
        expect(out).toContain('<a name="shortcuts"></a>')
        expect(out.indexOf('<a name="shortcuts"></a>')).toBeLessThan(out.indexOf('<h1'))
    })

    it('writes no anchor for a page without one', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        expect(html(build().files, 'guide/a.html')).not.toContain('<a name=')
    })

    it('treats an empty helpanchor as none, so a template can leave the key blank', () => {
        write('content/guide/a.md', withAnchor('A', 1, '""'))
        expect(html(build().files, 'guide/a.html')).not.toContain('<a name=')
    })

    it('rejects an anchor that is not letters, digits, hyphens, underscores or periods', () => {
        write('content/guide/a.md', withAnchor('A', 1, '"two words"'))
        expect(() => build()).toThrow(/content\/guide\/a\.md.*helpanchor/)
        write('content/guide/a.md', withAnchor('A', 1, '9lives'))
        expect(() => build()).toThrow(/content\/guide\/a\.md.*helpanchor/)
    })

    it('rejects an anchor used by two pages and names both', () => {
        write('content/guide/a.md', withAnchor('A', 1, 'dup'))
        write('content/guide/b.md', withAnchor('B', 2, 'dup'))
        expect(() => build()).toThrow(/content\/guide\/b\.md: helpanchor dup is already used by content\/guide\/a\.md/)
    })
})

describe('buildPages: images', () => {
    it('copies a used image into the bundle and rewrites its src', () => {
        write('content/guide/a.md', page('A', 1, '![pic](pic.png)'))
        write('content/guide/pic.png', 'PNGDATA')
        const { files } = build()
        const src = /<img src="([^"]*images[^"]*)"/.exec(html(files, 'guide/a.html'))[1]
        expect(src).toBe('../images/guide-pic.png')
        expect(files.get('images/guide-pic.png').toString()).toBe('PNGDATA')
    })

    it('finds an image in the shared assets folder and does not treat assets as a section', () => {
        write('content/assets/shot.png', 'SHOT')
        write('content/guide/a.md', page('A', 1, '![s](../assets/shot.png)'))
        const { files } = build()
        expect(files.get('images/assets-shot.png').toString()).toBe('SHOT')
    })

    it('uses a root-relative src for a top-level page', () => {
        write('content/top.md', page('Top', 1, '![s](shot.png)'))
        write('content/shot.png', 'S')
        expect(html(build().files, 'top.html')).toContain('src="images/shot.png"')
    })

    it('names the source file and line of a missing image', () => {
        write('content/guide/a.md', page('A', 1, '# A\n\n![x](nope.png)'))
        expect(() => build()).toThrow(/content\/guide\/a\.md:7.*nope\.png/)
    })

    it('leaves an external image alone', () => {
        write('content/guide/a.md', page('A', 1, '![x](https://example.com/p.png)'))
        expect(html(build().files, 'guide/a.html')).toContain('src="https://example.com/p.png"')
    })
})

describe('buildPages: template, sidebar and entry page', () => {
    it('wraps each page in the template with its title and a root-relative path', () => {
        write('content/guide/a.md', page('The A', 1, '# A'))
        const out = html(build().files, 'guide/a.html')
        expect(out).toContain('<title>The A</title>')
        expect(out).toContain('href="../css/style.css"')
        expect(out).toContain('<h1 id="a">A</h1>')
    })

    it('makes content/index.md the entry page', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        write('content/index.md', page('Start', 1, '# Start here\n\n[a](guide/a.md)'))
        const out = html(build().files, 'index.html')
        expect(out).toContain('<title>Start</title>')
        expect(out).toContain('>Start here</h1>')
        expect(out).toContain('href="guide/a.html"')
        expect(out).toContain('href="css/style.css"')
    })

    it('stops without content/index.md', () => {
        fs.rmSync(path.join(root, 'content/index.md'))
        write('content/guide/a.md', page('A', 1, '# A'))
        expect(() => build()).toThrow(/content\/index\.md/)
    })

    it('carries AppleTitle and never a robots meta tag', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        const { files } = build()
        for (const name of ['guide/a.html', 'index.html']) {
            expect(html(files, name)).toContain('<meta name="AppleTitle" content="MarkupEditor Help">')
            expect(html(files, name)).not.toContain('name="robots"')
        }
    })

    it('lists sections and pages in numeric order in the sidebar data', () => {
        write('content/guide/a.md', page('Ten', 10, '# A'))
        write('content/guide/b.md', page('Two', 2, '# B'))
        write('content/other/c.md', page('C', 1, '# C'))
        write('content/top.md', page('Top', 0, '# Top'))
        const { toc, files } = build()
        // The entry page leads, whatever its order.
        expect(toc.pages.map(p => p.title)).toEqual(['Start', 'Top'])
        expect(toc.sections.map(s => s.title)).toEqual(['Guide', 'Other'])
        expect(toc.sections[0].pages).toEqual([
            { title: 'Two', href: 'guide/b.html' },
            { title: 'Ten', href: 'guide/a.html' },
        ])
        expect(html(files, 'toc.js')).toContain('"Two"')
    })

    it('copies the stylesheet and sidebar script from the template', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        const { files } = build()
        expect(html(files, 'css/style.css')).toBe('body {}')
        expect(html(files, 'js/sidebar.js')).toBe('// sidebar')
    })

    it('puts the logo and app version in every page', () => {
        write('content/guide/a.md', page('A', 1, '# A'))
        const { files } = build('1.2.3 (45)')
        expect(html(files, 'index.html')).toContain('<p class="version">1.2.3 (45)</p>')
        expect(html(files, 'index.html')).toContain('src="img/logo.svg"')
        expect(html(files, 'guide/a.html')).toContain('<p class="version">1.2.3 (45)</p>')
        expect(html(files, 'guide/a.html')).toContain('src="../img/logo.svg"')
        expect(files.get('img/logo.svg').toString()).toBe('svg')
    })
})
