import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { BOOK_NAME } from '../src/book.js'

const plist = fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../MarkupEditorApp/Info.plist'), 'utf8')
const valueOf = key => new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(plist)?.[1]

describe('app Info.plist and the book', () => {
    it('names the book the build names', () => {
        expect(valueOf('CFBundleHelpBookName')).toBe(BOOK_NAME)
    })

    it('names the folder the copy phase installs', () => {
        expect(valueOf('CFBundleHelpBookFolder')).toBe('MarkupEditor.help')
    })
})
