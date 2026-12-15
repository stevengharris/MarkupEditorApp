// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { renderMath, renderMathForExport } from '../src/render.js'

function parse(svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  expect(doc.querySelector('parsererror')).toBeNull()
  return doc.documentElement
}

describe('renderMath', () => {
  it('returns a single SVG element drawn in the text color', () => {
    const svg = parse(renderMath('x^2'))
    expect(svg.localName).toBe('svg')
    expect(svg.getAttribute('viewBox')).toBeTruthy()
    expect(svg.querySelector('[stroke="currentColor"]')).not.toBeNull()
    expect(svg.querySelectorAll('path').length).toBeGreaterThan(1)
  })

  it('draws characters from the on-demand font ranges as paths, not fallback text', () => {
    const svg = parse(renderMath('\\mathbb{R} \\to \\mathfrak{g} \\quad \\text{h\u00e9llo \u03a9 \u0416}'))
    expect(svg.querySelector('text')).toBeNull()
  })

  it.each([
    '\\begin{align} a &= b \\\\ c &= d \\end{align}',
    '\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}',
    '\\boxed{E = mc^2} + \\cancel{y}',
    '\\newcommand{\\R}{\\mathbb{R}} \\R^n',
    '\\color{red}{x}',
  ])('renders %s', (source) => {
    expect(() => parse(renderMath(source))).not.toThrow()
  })

  it('styles table rules and frames so they are not filled solid', () => {
    const svg = parse(renderMath('\\begin{array}{|c|} \\hline a \\\\ \\hline \\end{array}'))
    expect(svg.querySelector('style').textContent).toMatch(/data-frame[^}]*fill:\s*none/)
  })

  it.each([
    ['\\frac{1', /close brace/i],
    ['\\nosuchmacro', /nosuchmacro/],
  ])('throws on %s', (source, message) => {
    expect(() => renderMath(source)).toThrow(message)
  })

  it.each([
    '\\href{javascript:alert(1)}{x}',
    '\\style{color:red}{x}',
    '\\require{html}',
  ])('refuses %s', (source) => {
    expect(() => renderMath(source)).toThrow()
  })

  it('does not carry a macro from one block into the next', () => {
    renderMath('\\newcommand{\\mine}{x} \\mine')
    expect(() => renderMath('\\mine')).toThrow()
  })

  it('does not carry equation numbers or labels from one render into the next', () => {
    const source = '\\begin{equation} x \\label{a} \\end{equation}'
    expect(() => { renderMath(source); renderMath(source) }).not.toThrow()
  })
})

describe('renderMathForExport', () => {
  it.each(['x^2', 'a = b \\tag{1}'])('gives %s a pixel-sized viewBox', (source) => {
    const svg = parse(renderMathForExport(source))
    const [, , width, height] = svg.getAttribute('viewBox').split(' ').map(Number)
    expect(width).toBeGreaterThan(5)
    expect(width).toBeLessThan(400)
    expect(height).toBeGreaterThan(5)
    expect(height).toBeLessThan(100)
    expect(svg.getAttribute('width')).toBe(String(width))
    const inner = svg.querySelector('svg')
    expect(inner.getAttribute('width')).toBe(String(width))
    expect(inner.getAttribute('height')).toBe(String(height))
  })
})
