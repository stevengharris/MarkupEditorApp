import { MU } from 'markupeditor'
import { embedDiagrams, svgSize } from 'markupeditor-plugin-kit/diagrams'

/** `svg` with the pixel width and height of its viewBox in place of a relative width, which an image shows at no size. */
export function sizedSvg(svg) {
  const { width, height } = svgSize(svg)
  return svg.replace(/<svg\b([^>]*)>/, (_, attributes) => {
    const rest = attributes.replace(/\swidth="[^"]*"/, '').replace(/\sheight="[^"]*"/, '')
    return `<svg${rest} width="${width}" height="${height}">`
  })
}

/**
 * `html` with each code block that a registered renderer draws, such as a Mermaid diagram or an equation, replaced
 * by an image of the drawing. Other code blocks are left alone.
 *
 * @param {string} html - the document body as HTML
 * @returns {Promise<string>} the HTML with the drawings embedded
 */
export async function embedPageDiagrams(html) {
  const renderers = MU.diagramRenderers ?? {}
  const sized = Object.fromEntries(Object.entries(renderers).map(([language, render]) =>
    [language, async (source, options) => sizedSvg(await render(source, options))]))
  MU.diagramRenderers = sized
  try {
    return await embedDiagrams(html, [], { format: 'svg' })
  } finally {
    MU.diagramRenderers = renderers
  }
}
