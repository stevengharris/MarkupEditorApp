import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const script = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../book/template/sidebar.js'), 'utf8')

const BOOK = 'file:///Help/en.lproj/'
const toc = {
    pages: [{ title: 'Getting Started', href: 'index.html' }],
    sections: [
        { title: 'Editing', pages: [
            { title: 'Overview', href: 'editing/overview.html' },
            { title: 'Tables', href: 'editing/tables.html' },
        ] },
    ],
}

// Runs the page script against just enough of a page, and returns a way to press keys on it.
function open(page, { scrollY = 0, height = 500, contentHeight = 500, contentWidth = 800 } = {}) {
    const made = []
    const element = () => {
        const node = { attributes: {}, appendChild() {}, setAttribute(name, value) { this.attributes[name] = value } }
        made.push(node)
        return node
    }
    const went = []
    let onKey
    const root = page.includes('/') ? '../'.repeat(page.split('/').length - 1) : ''
    const context = {
        URL,
        location: { href: BOOK + page, assign: url => went.push(url.slice(BOOK.length)) },
        innerHeight: height,
        innerWidth: 800,
        scrollY,
        helpToc: toc,
        document: {
            body: { getAttribute: () => root },
            documentElement: { scrollHeight: contentHeight, scrollWidth: contentWidth },
            getElementById: element,
            createElement: element,
            addEventListener: (type, listener) => { if (type === 'keydown') onKey = listener },
        },
    }
    context.window = context
    vm.runInNewContext(script, context)
    const press = (key, flags = {}) => {
        onKey({ key, preventDefault() {}, ...flags })
        return went.at(-1)
    }
    press.marked = () => made.filter(node => node.attributes['aria-current'] === 'page').map(node => node.textContent)
    press.links = () => made.filter(node => node.href).length
    return press
}

describe('sidebar selection', () => {
    it('marks the page being shown, even when the address names a heading', () => {
        expect(open('editing/tables.html').marked()).toEqual(['Tables'])
        expect(open('editing/overview.html#setup').marked()).toEqual(['Overview'])
    })

    it('marks the entry page, which leads the list', () => {
        expect(open('index.html').marked()).toEqual(['Getting Started'])
        expect(open('index.html').links()).toBe(3)
    })
})

describe('page keys', () => {
    it('moves to the next and previous page with the arrow keys, across sections', () => {
        expect(open('editing/overview.html')('ArrowRight')).toBe('editing/tables.html')
        expect(open('editing/overview.html')('ArrowLeft')).toBe('index.html')
    })

    it('treats the entry page as the first page', () => {
        expect(open('index.html')('ArrowRight')).toBe('editing/overview.html')
        expect(open('editing/overview.html')('ArrowLeft')).toBe('index.html')
        expect(open('index.html')('ArrowLeft')).toBeUndefined()
    })

    it('stops at the last page', () => {
        expect(open('editing/tables.html')('ArrowRight')).toBeUndefined()
    })

    it('turns the page with Page Down only at the bottom, and Page Up only at the top', () => {
        const long = { contentHeight: 2000 }
        expect(open('editing/overview.html', long)('PageDown')).toBeUndefined()
        expect(open('editing/overview.html', { ...long, scrollY: 1500 })('PageDown')).toBe('editing/tables.html')
        expect(open('editing/overview.html', { ...long, scrollY: 1500 })('PageUp')).toBeUndefined()
        expect(open('editing/overview.html', long)('PageUp')).toBe('index.html')
    })

    it('does not turn pages while a key is held down', () => {
        expect(open('editing/overview.html')('PageDown', { repeat: true })).toBeUndefined()
    })

    it('leaves modified keys to the viewer', () => {
        for (const flag of ['metaKey', 'ctrlKey', 'altKey', 'shiftKey']) {
            expect(open('editing/overview.html')('ArrowRight', { [flag]: true })).toBeUndefined()
        }
    })

    it('leaves the arrow keys to a page that scrolls sideways', () => {
        expect(open('editing/overview.html', { contentWidth: 1200 })('ArrowRight')).toBeUndefined()
    })
})
