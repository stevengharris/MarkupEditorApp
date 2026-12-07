import { describe, expect, it } from 'vitest'
import { headingSlug, headingSlugs } from '../src/slugs.js'

describe('headingSlug', () => {
    it('drops punctuation, keeps hyphens and underscores, turns spaces into hyphens', () => {
        expect(headingSlug("What's new, a_b-c?")).toBe('whats-new-a_b-c')
    })

    it('keeps letters of any alphabet, lowercased', () => {
        expect(headingSlug('Über Привет 你好')).toBe('über-привет-你好')
    })

    it('drops superscript and circled digits and keeps an emoji variation selector', () => {
        expect(headingSlug('x² ① y')).toBe('x--y')
        expect(headingSlug('I ❤️ it')).toBe('i-️-it')
    })

    it('cuts to 40 code points without splitting one outside the BMP', () => {
        const a = 'a'.repeat(39)
        expect(headingSlug(a + '𝒜𝒜')).toBe(a + '𝒜')
        expect(headingSlug('This paragraph text is long enough to be cut at forty characters'))
            .toBe('this-paragraph-text-is-long-enough-to-be')
    })

    it('does not collapse runs of spaces', () => {
        expect(headingSlug('a  b')).toBe('a--b')
    })
})

describe('headingSlugs', () => {
    it('numbers repeats -1, -2 in document order', () => {
        expect(headingSlugs(['Intro', 'Intro', 'Other', 'Intro'])).toEqual(['intro', 'intro-1', 'other', 'intro-2'])
    })
})
