import { MU, NodeSelection } from 'markupeditor'
import { rasterizeSvg, svgSize } from 'markupeditor-plugin-kit/diagrams'

/** The code block the selection is, or is in, or null. */
function selectedCodeBlock(view) {
  const { selection } = view.state
  if (selection instanceof NodeSelection) return selection.node.type.name === 'code_block' ? selection.node : null
  return selection.$from.parent.type.name === 'code_block' ? selection.$from.parent : null
}

/** The language of the selected code block when a renderer is registered for it, otherwise null. */
export function diagramLanguage(view) {
  const language = selectedCodeBlock(view)?.attrs.language
  return language && typeof MU.diagramRenderers?.[language] === 'function' ? language : null
}

/**
 * Render the selected diagram code block as a PNG.
 *
 * @param {{view?: object, rasterize?: Function}} [options]
 * @returns {Promise<{png: string}>} the PNG as base64
 */
export async function copyableDiagram({ view = MU.activeView(), rasterize = rasterizeSvg } = {}) {
  const language = view && diagramLanguage(view)
  if (!language) throw new Error('the selection is not a diagram')
  const source = selectedCodeBlock(view).textContent
  const svg = await MU.diagramRenderers[language](source, { plainLabels: false })
  const { width, height } = svgSize(svg)
  const uri = await rasterize(svg, width, height)
  return { png: uri.slice(uri.indexOf(',') + 1) }
}
