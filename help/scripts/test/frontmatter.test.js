import { describe, expect, it } from 'vitest'
import { splitFrontmatter, readFrontmatter } from '../src/frontmatter.js'

describe('splitFrontmatter', () => {
    it('separates a leading --- block from the body', () => {
        const { frontmatter, body } = splitFrontmatter('---\ntitle: A\n---\n# Heading\n', 'a.md')
        expect(frontmatter).toBe('title: A')
        expect(body).toBe('# Heading\n')
    })

    it('gives empty front matter and the whole file when there is no fence', () => {
        const text = '# Heading\n\ntext\n'
        expect(splitFrontmatter(text, 'a.md')).toEqual({ frontmatter: '', body: text })
    })

    it('reads a file with CRLF line endings', () => {
        const { frontmatter, body } = splitFrontmatter('---\r\ntitle: A\r\n---\r\nbody\r\n', 'a.md')
        expect(frontmatter).toBe('title: A')
        expect(body).toBe('body\r\n')
    })

    it('names the file when the closing fence is missing', () => {
        expect(() => splitFrontmatter('---\ntitle: A\nbody\n', 'docs/a.md')).toThrow(/docs\/a\.md/)
    })

    it('does not treat a later --- rule as front matter', () => {
        const text = '# Heading\n\n---\n\nmore\n'
        expect(splitFrontmatter(text, 'a.md').frontmatter).toBe('')
    })
})

describe('readFrontmatter', () => {
    it('parses the keys with parseFrontmatter and converts order to a number', () => {
        const { data, body } = readFrontmatter('---\ntitle: A\norder: 10\n---\nbody', 'a.md')
        expect(data.title).toBe('A')
        expect(data.order).toBe(10)
        expect(body).toBe('body')
    })

    it('accepts a negative integer order', () => {
        expect(readFrontmatter('---\ntitle: A\norder: -2\n---\n', 'a.md').data.order).toBe(-2)
    })

    it.each(['1.5', 'abc', '10x', ''])('rejects order %j and names the file', (order) => {
        expect(() => readFrontmatter(`---\ntitle: A\norder: ${order}\n---\n`, 'docs/a.md')).toThrow(/docs\/a\.md/)
    })

    it('leaves order undefined when the key is absent', () => {
        expect(readFrontmatter('---\ntitle: A\n---\n', 'a.md').data.order).toBeUndefined()
    })
})
