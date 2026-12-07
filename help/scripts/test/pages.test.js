import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { collectPages } from '../src/pages.js'

let root

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'helpbook-'))
})

afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
})

function write(rel, text) {
    const file = path.join(root, rel)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
}

const page = (title, order) => `---\ntitle: ${title}\norder: ${order}\n---\nbody of ${title}\n`
const section = (title, order) => `---\ntitle: ${title}\norder: ${order}\n---\n`

describe('collectPages', () => {
    it('gives a page its front matter, path and body', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/intro.md', '---\ntitle: Intro\norder: 3\ndescription: First.\n---\nHello\n')
        const { sections } = collectPages(root)
        expect(sections).toHaveLength(1)
        expect(sections[0].pages[0]).toMatchObject({
            path: 'content/guide/intro.md', section: 'guide', title: 'Intro', order: 3,
            description: 'First.', body: 'Hello\n',
        })
    })

    it('takes the section title and order from _section.md', () => {
        write('content/guide/_section.md', section('The Guide', 4))
        write('content/guide/intro.md', page('Intro', 1))
        const { sections } = collectPages(root)
        expect(sections[0]).toMatchObject({ folder: 'guide', title: 'The Guide', order: 4 })
    })

    it('does not list _section.md as a page', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/intro.md', page('Intro', 1))
        expect(collectPages(root).sections[0].pages.map(p => p.title)).toEqual(['Intro'])
    })

    it('sorts pages by numeric order within a section', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/a.md', page('Ten', 10))
        write('content/guide/b.md', page('Two', 2))
        expect(collectPages(root).sections[0].pages.map(p => p.title)).toEqual(['Two', 'Ten'])
    })

    it('sorts sections by numeric order', () => {
        write('content/a/_section.md', section('Ten', 10))
        write('content/a/p.md', page('P', 1))
        write('content/b/_section.md', section('Two', 2))
        write('content/b/p.md', page('P', 1))
        expect(collectPages(root).sections.map(s => s.title)).toEqual(['Two', 'Ten'])
    })

    it('collects top-level pages separately, sorted by order', () => {
        write('content/b.md', page('Second', 2))
        write('content/a.md', page('First', 1))
        const { pages, sections } = collectPages(root)
        expect(pages.map(p => p.title)).toEqual(['First', 'Second'])
        expect(pages[0].section).toBe('')
        expect(sections).toEqual([])
    })

    it('ignores files that are not Markdown', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/intro.md', page('Intro', 1))
        write('content/guide/pic.png', 'x')
        expect(collectPages(root).sections[0].pages).toHaveLength(1)
    })

    it('rejects a page with no title and names the file', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/bad.md', '---\norder: 1\n---\nbody')
        expect(() => collectPages(root)).toThrow(/content\/guide\/bad\.md/)
    })

    it('rejects a page with no front matter and names the file', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/bad.md', 'just text')
        expect(() => collectPages(root)).toThrow(/content\/guide\/bad\.md/)
    })

    it('rejects a page with no order and names the file', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/bad.md', '---\ntitle: Bad\n---\nbody')
        expect(() => collectPages(root)).toThrow(/content\/guide\/bad\.md/)
    })

    it('rejects a non-integer page order and names the file', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/bad.md', '---\ntitle: Bad\norder: 1.5\n---\nbody')
        expect(() => collectPages(root)).toThrow(/content\/guide\/bad\.md/)
    })

    it('rejects a section folder with no _section.md and names the folder', () => {
        write('content/guide/intro.md', page('Intro', 1))
        expect(() => collectPages(root)).toThrow(/content\/guide/)
    })

    it('rejects a _section.md with no title or no order and names the file', () => {
        write('content/guide/_section.md', '---\norder: 1\n---\n')
        write('content/guide/intro.md', page('Intro', 1))
        expect(() => collectPages(root)).toThrow(/content\/guide\/_section\.md/)
        write('content/guide/_section.md', '---\ntitle: Guide\n---\n')
        expect(() => collectPages(root)).toThrow(/content\/guide\/_section\.md/)
    })

    it.each(['build', 'scripts'])('rejects a folder named %s at the top and names it', (name) => {
        write(`content/${name}/_section.md`, section('X', 1))
        expect(() => collectPages(root)).toThrow(new RegExp(`content/${name}`))
    })

    it.each(['build', 'scripts'])('rejects a folder named %s at depth, outside content too', (name) => {
        write(`template/deep/${name}/x.css`, 'x')
        expect(() => collectPages(root)).toThrow(new RegExp(`template/deep/${name}`))
    })

    it('accepts a file whose name merely contains build', () => {
        write('content/guide/_section.md', section('Guide', 1))
        write('content/guide/building.md', page('Building', 1))
        expect(() => collectPages(root)).not.toThrow()
    })
})
