// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

describe('font ranges', () => {
  it('imports every dynamic range the font ships', () => {
    const font = createRequire(import.meta.url).resolve('@mathjax/mathjax-newcm-font/js/svg/dynamic/latin.js')
    const shipped = readdirSync(path.dirname(font)).filter((name) => name.endsWith('.js'))
    const source = readFileSync(path.resolve(import.meta.dirname, '../src/font-ranges.js'), 'utf8')
    const imported = [...source.matchAll(/dynamic\/([\w-]+\.js)'/g)].map((match) => match[1])
    expect(imported.sort()).toEqual(shipped.sort())
  })
})
