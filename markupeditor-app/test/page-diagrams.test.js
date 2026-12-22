import { describe, it, expect, afterEach } from 'vitest'
import { MU } from 'markupeditor'
import { sizedSvg, embedPageDiagrams } from '../src/page-diagrams.js'

const relative = '<svg id="a" width="100%" viewBox="4 4 600 180"><g/></svg>'

describe('sizedSvg', () => {
  it('replaces a relative width with the size of the viewBox', () => {
    expect(sizedSvg(relative)).toBe('<svg id="a" viewBox="4 4 600 180" width="600" height="180"><g/></svg>')
  })
})

describe('embedPageDiagrams', () => {
  afterEach(() => { MU.diagramRenderers = undefined })
  const html = '<p>x</p><pre><code class="language-mermaid">graph</code></pre>'

  it('replaces a drawn code block with an image of the sized drawing', async () => {
    MU.diagramRenderers = { mermaid: async () => relative }
    const result = await embedPageDiagrams(html)
    expect(result).toContain('<img src="data:image/svg+xml;base64,')
    expect(result).toContain('width="600" height="180"')
    expect(result).not.toContain('language-mermaid')
  })

  it('leaves the registered renderers as they were', async () => {
    const renderers = { mermaid: async () => relative }
    MU.diagramRenderers = renderers
    await embedPageDiagrams(html)
    expect(MU.diagramRenderers).toBe(renderers)
  })

  it('leaves a code block with no renderer', async () => {
    const swift = '<pre><code class="language-swift">let x</code></pre>'
    MU.diagramRenderers = {}
    expect(await embedPageDiagrams(swift)).toBe(swift)
  })
})
