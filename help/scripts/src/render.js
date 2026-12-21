import { execFileSync } from 'node:child_process'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { BookError, PrerequisiteError } from './errors.js'
import { collectPages } from './pages.js'
import { BOOK_NAME, PAGES, ENTRY_PAGE } from './book.js'
import { headingSlugs } from './slugs.js'

const EXTERNAL = /^([a-z][a-z0-9+.-]*:|\/\/)/i
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }

const stripTags = html => html.replace(/<[^>]*>/g, '')
const decodeEntities = text => text.replace(/&(amp|lt|gt|quot|#39);/g, m => ENTITIES[m])
const htmlOf = rel => rel.replace(/^content\//, '').replace(/\.md$/i, '.html')
const depthOf = htmlPath => htmlPath.split('/').length - 1
// A page's path from its own folder to the top of the bundle.
const rootOf = htmlPath => '../'.repeat(depthOf(htmlPath))

const EXPIRED = 'The MarkupEditor evaluation has expired'

// markup runs in the temporary directory because a coverage-instrumented build writes default.profraw into its cwd.
// markup exits 1 for an expired evaluation as it does for a bad file, so the message tells them apart.
function convert(markup, file) {
    try {
        return execFileSync(markup, ['export', '--format', 'html', '--images', 'link', '--output', '-', path.resolve(file)],
            { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], cwd: os.tmpdir() })
    } catch (error) {
        const detail = String(error.stderr ?? '').trim()
        if (detail.includes(EXPIRED)) throw new PrerequisiteError(detail)
        throw new BookError(path.relative(process.cwd(), file) || file, 0, `markup export failed: ${detail || error.message}`)
    }
}

// Gives each heading an id and returns the ids in document order.
function addHeadingIds(html) {
    const headings = [...html.matchAll(/<h([1-6])(\s[^>]*)?>([\s\S]*?)<\/h\1>/g)]
    const ids = headingSlugs(headings.map(m => decodeEntities(stripTags(m[3]))))
    let i = 0
    const out = html.replace(/<h([1-6])(\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (_, level, attrs = '', inner) => {
        const rest = attrs.replace(/\sid="[^"]*"/, '')
        return `<h${level} id="${ids[i++]}"${rest}>${inner}</h${level}>`
    })
    return { html: out, ids }
}

// Finds the source line of each target in turn, so two uses of one target get their own lines.
function lineFinder(sourceText) {
    const lines = sourceText.split('\n')
    let from = 0
    return target => {
        let i = lines.findIndex((line, n) => n >= from && line.includes(target))
        if (i < 0) i = lines.findIndex(line => line.includes(target))
        if (i < 0) return 1
        from = i
        return i + 1
    }
}

function splitTarget(raw) {
    const hash = raw.indexOf('#')
    const decode = s => { try { return decodeURIComponent(s) } catch { return s } }
    return hash < 0 ? { file: decode(raw), fragment: '' } : { file: decode(raw.slice(0, hash)), fragment: decode(raw.slice(hash + 1)) }
}

function rewriteLinks(page, html, byHtml, lineOf) {
    return html.replace(/(<a\b[^>]*?\shref=")([^"]*)(")/g, (whole, pre, raw, post) => {
        const href = decodeEntities(raw)
        if (!href || EXTERNAL.test(href)) return whole
        const line = lineOf(href)
        const { file, fragment } = splitTarget(href)
        let targetHtml = htmlOf(page.path), shown = file
        if (file) {
            if (!/\.md$/i.test(file)) {
                throw new BookError(page.path, line, `link must point to a page (.md) or an external address: ${href}`)
            }
            targetHtml = htmlOf(path.posix.join(path.posix.dirname(page.path), file))
            if (!byHtml.has(targetHtml)) throw new BookError(page.path, line, `link to a page that does not exist: ${href}`)
            shown = file.replace(/\.md$/i, '.html').split('/').map(encodeURIComponent).join('/')
        }
        if (fragment && !byHtml.get(targetHtml).ids.includes(fragment)) {
            throw new BookError(page.path, line, `link to a heading that does not exist: ${href}`)
        }
        return `${pre}${shown}${fragment ? '#' + fragment : ''}${post}`
    })
}

function rewriteImages(page, html, contentDir, lineOf, files) {
    return html.replace(/(<img\b[^>]*?\ssrc=")([^"]*)(")/g, (whole, pre, raw, post) => {
        const src = decodeEntities(raw)
        if (!src || EXTERNAL.test(src)) return whole
        const abs = path.resolve(page.dir, splitTarget(src).file)
        if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
            throw new BookError(page.path, lineOf(src), `image does not exist: ${src}`)
        }
        const rel = path.relative(contentDir, abs)
        if (rel.startsWith('..')) throw new BookError(page.path, lineOf(src), `image is outside content: ${src}`)
        const name = `images/${rel.split(path.sep).join('-')}`
        files.set(name, fs.readFileSync(abs))
        return `${pre}${rootOf(htmlOf(page.path))}${name}${post}`
    })
}

// A page without the book's AppleTitle, or with a robots meta tag, builds a Help index that is
// silently empty, so every page is checked.
function checkMetaTags(files) {
    for (const [name, content] of files) {
        if (!name.endsWith('.html')) continue
        const title = /<meta\s+name="AppleTitle"\s+content="([^"]*)"/.exec(content)?.[1]
        if (title !== BOOK_NAME) {
            throw new BookError('template/page.html', 0, `${name} needs <meta name="AppleTitle" content="${BOOK_NAME}">`)
        }
        if (/<meta\s+name="robots"/i.test(content)) {
            throw new BookError('template/page.html', 0, `${name} has a robots meta tag, which makes Help index nothing`)
        }
    }
}

const fill = (template, values) => template.replace(/\{\{(\w+)\}\}/g, (m, key) => values[key] ?? m)

function entryContent(toc) {
    const link = p => `<li><a href="${p.href.slice(PAGES.length)}">${p.title}</a></li>`
    const sections = toc.sections.map(s => `<h2>${s.title}</h2>\n<ul>\n${s.pages.map(link).join('\n')}\n</ul>`)
    const top = toc.pages.length ? [`<ul>\n${toc.pages.map(link).join('\n')}\n</ul>`] : []
    return [...top, ...sections].join('\n') + '\n'
}

// Help finds a page by its anchor, so two pages with one anchor would make one unreachable.
function checkAnchorsUnique(pages) {
    const seen = new Map()
    for (const page of pages) {
        if (!page.helpAnchor) continue
        const first = seen.get(page.helpAnchor)
        if (first) throw new BookError(page.path, 0, `helpanchor ${page.helpAnchor} is already used by ${first}`)
        seen.set(page.helpAnchor, page.path)
    }
}

// Converts every page and returns the bundle's en.lproj files in memory, keyed by relative path:
// pages, images, sidebar data (toc.js), the stylesheet and sidebar script, and index.html.
// Nothing is written to disk; `appVersion` fills {{appVersion}} in every page's template.
export function buildPages({ sourceDir, markup, appVersion }) {
    const { pages: topPages, sections } = collectPages(sourceDir)
    const contentDir = path.join(sourceDir, 'content')
    const template = fs.readFileSync(path.join(sourceDir, 'template', 'page.html'), 'utf8')

    const all = [...topPages, ...sections.flatMap(s => s.pages)]
    const byHtml = new Map()
    for (const page of all) {
        const file = path.join(sourceDir, page.path)
        const { html, ids } = addHeadingIds(convert(markup, file))
        Object.assign(page, { dir: path.dirname(file), html, ids, source: fs.readFileSync(file, 'utf8') })
        byHtml.set(htmlOf(page.path), page)
    }

    checkAnchorsUnique(all)
    const files = new Map()
    for (const page of all) {
        const htmlPath = htmlOf(page.path)
        const links = rewriteLinks(page, page.html, byHtml, lineFinder(page.source))
        const body = rewriteImages(page, links, contentDir, lineFinder(page.source), files)
        const anchor = page.helpAnchor ? `<a name="${page.helpAnchor}"></a>\n` : ''
        files.set(PAGES + htmlPath, fill(template, { title: page.title, root: rootOf(htmlPath), appVersion, content: anchor + body }))
    }

    const entry = p => ({ title: p.title, href: PAGES + htmlOf(p.path) })
    const toc = {
        pages: topPages.map(entry),
        sections: sections.map(s => ({ title: s.title, pages: s.pages.map(entry) })),
    }
    files.set(ENTRY_PAGE, fill(template, { title: BOOK_NAME, root: rootOf('index.html'), appVersion, content: entryContent(toc) }))
    checkMetaTags(files)
    files.set('toc.js', `window.helpToc = ${JSON.stringify(toc)};\n`)
    files.set('img/logo.svg', fs.readFileSync(path.join(sourceDir, 'template', 'logo.svg')))
    files.set('css/style.css', fs.readFileSync(path.join(sourceDir, 'template', 'style.css')))
    files.set('js/sidebar.js', fs.readFileSync(path.join(sourceDir, 'template', 'sidebar.js')))
    return { files, toc }
}
