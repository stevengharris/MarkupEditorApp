import { describe, it, expect } from 'vitest'
import { exposePreamble } from '../src/preamble-html.js'

const pre = (language, text) => `<pre><code class="language-${language}">${text}</code></pre>`

describe('exposePreamble', () => {
  it('writes the opening html code block as the html it holds', () => {
    const html = pre('html', '&lt;p align="center"&gt;Hi&lt;/p&gt;') + '<h1>T</h1>'
    expect(exposePreamble(html)).toBe('<p align="center">Hi</p><h1>T</h1>')
  })

  it('finds the block after the metadata block and leaves the metadata alone', () => {
    const html = pre('metadata', 'title: x') + pre('html', '&lt;b&gt;x&lt;/b&gt;') + '<p>t</p>'
    expect(exposePreamble(html)).toBe(pre('metadata', 'title: x') + '<b>x</b><p>t</p>')
  })

  it('leaves an html code block that is not the opening block', () => {
    const html = '<p>t</p>' + pre('html', '&lt;b&gt;x&lt;/b&gt;')
    expect(exposePreamble(html)).toBe(html)
  })

  it('leaves a document with no html block', () => {
    const html = pre('swift', 'let x = 1') + '<p>t</p>'
    expect(exposePreamble(html)).toBe(html)
  })
})
