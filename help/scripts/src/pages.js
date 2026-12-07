import fs from 'node:fs'
import path from 'node:path'
import { BookError } from './errors.js'
import { readFrontmatter } from './frontmatter.js'

const FORBIDDEN = new Set(['build', 'scripts'])
const SECTION_FILE = '_section.md'
const SHARED_ASSETS = 'assets'

// The repository ignores unanchored build/ and scripts/, which would silently drop these folders.
function rejectForbiddenFolders(dir, rel = '') {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const entryRel = rel ? `${rel}/${entry.name}` : entry.name
        if (FORBIDDEN.has(entry.name)) {
            throw new BookError(entryRel, 0, `a folder named "${entry.name}" is ignored by git and cannot be used`)
        }
        rejectForbiddenFolders(path.join(dir, entry.name), entryRel)
    }
}

function requireTitleAndOrder(data, file) {
    if (!data.title || typeof data.title !== 'string') throw new BookError(file, 0, 'missing title')
    if (data.order === undefined) throw new BookError(file, 0, 'missing order')
}

// An anchor is a name in an HTML name attribute that Help looks up, so it starts with a letter.
const ANCHOR = /^[A-Za-z][A-Za-z0-9_.-]*$/

function readAnchor(data, file) {
    if (data.helpanchor === undefined || data.helpanchor === '') return ''
    if (typeof data.helpanchor !== 'string' || !ANCHOR.test(data.helpanchor)) {
        throw new BookError(file, 0, `helpanchor must start with a letter and use only letters, digits, hyphens, underscores and periods, not ${JSON.stringify(data.helpanchor)}`)
    }
    return data.helpanchor
}

function readPage(sourceDir, rel, section) {
    const { data, body } = readFrontmatter(fs.readFileSync(path.join(sourceDir, rel), 'utf8'), rel)
    requireTitleAndOrder(data, rel)
    return {
        path: rel, section, title: data.title, order: data.order,
        description: typeof data.description === 'string' ? data.description : '',
        helpAnchor: readAnchor(data, rel), body,
    }
}

const byOrder = (a, b) => a.order - b.order || a.path?.localeCompare(b.path) || 0

function markdownFiles(dir) {
    return fs.readdirSync(dir, { withFileTypes: true })
        .filter(e => e.isFile() && e.name.endsWith('.md') && e.name !== SECTION_FILE)
        .map(e => e.name)
        .sort()
}

// Returns { pages, sections }: top-level pages, and each section folder's title, order and pages.
// Everything is sorted by numeric order; ties fall back to path.
export function collectPages(sourceDir) {
    rejectForbiddenFolders(sourceDir)
    const contentDir = path.join(sourceDir, 'content')
    const pages = markdownFiles(contentDir).map(name => readPage(sourceDir, `content/${name}`, '')).sort(byOrder)
    const sections = []
    for (const entry of fs.readdirSync(contentDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === SHARED_ASSETS) continue
        const folder = entry.name
        const sectionRel = `content/${folder}/${SECTION_FILE}`
        if (!fs.existsSync(path.join(sourceDir, sectionRel))) {
            throw new BookError(`content/${folder}`, 0, `section folder has no ${SECTION_FILE}`)
        }
        const { data } = readFrontmatter(fs.readFileSync(path.join(sourceDir, sectionRel), 'utf8'), sectionRel)
        requireTitleAndOrder(data, sectionRel)
        const sectionPages = markdownFiles(path.join(contentDir, folder))
            .map(name => readPage(sourceDir, `content/${folder}/${name}`, folder))
            .sort(byOrder)
        sections.push({ folder, title: data.title, order: data.order, pages: sectionPages, path: sectionRel })
    }
    sections.sort(byOrder)
    return { pages, sections }
}
