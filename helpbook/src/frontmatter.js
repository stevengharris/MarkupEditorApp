import { BookError } from './errors.js'
import { parseFrontmatter } from 'markupeditor-plugin-kit/metadata'

// A file with no leading --- line has no front matter. `file` names the source in errors.
export function splitFrontmatter(text, file) {
    const lines = text.split('\n')
    if (lines[0].replace(/\r$/, '') !== '---') return { frontmatter: '', body: text }
    const close = lines.findIndex((line, i) => i > 0 && line.replace(/\r$/, '') === '---')
    if (close < 0) throw new BookError(file, 0, 'front matter has no closing ---')
    return {
        frontmatter: lines.slice(1, close).join('\n').replace(/\r$/, ''),
        body: lines.slice(close + 1).join('\n'),
    }
}

// parseInt would accept "10x", so the whole value is checked.
function parseOrder(value, file) {
    if (value === undefined) return undefined
    if (typeof value !== 'string' || !/^-?\d+$/.test(value.trim())) {
        throw new BookError(file, 0, `order must be an integer, not ${JSON.stringify(value)}`)
    }
    return Number(value.trim())
}

export function readFrontmatter(text, file) {
    const { frontmatter, body } = splitFrontmatter(text, file)
    const data = parseFrontmatter(frontmatter)
    if ('order' in data) data.order = parseOrder(data.order, file)
    return { data, body }
}
