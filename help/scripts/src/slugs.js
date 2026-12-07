// Heading ids follow the rule MarkupEditor gives a heading, so a #fragment link written in the
// editor resolves here: keep letters, combining marks, decimal digits, connector punctuation and
// "-", turn each space into "-", and cut to 40 code points.
export function headingSlug(text) {
    const slug = text.toLowerCase()
        .replace(/[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc} -]/gu, '')
        .replaceAll(' ', '-')
    return Array.from(slug).slice(0, 40).join('')
}

// Repeats are numbered -1, -2 by position among all headings, as the editor numbers them.
export function headingSlugs(texts) {
    const seen = new Map()
    return texts.map(text => {
        const slug = headingSlug(text)
        const count = seen.get(slug) ?? 0
        seen.set(slug, count + 1)
        return count === 0 ? slug : `${slug}-${count}`
    })
}
