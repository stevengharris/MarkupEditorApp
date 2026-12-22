import { Plugin, PluginKey, Decoration, DecorationSet } from 'markupeditor'

/**
 * The editor turns spelling and autocorrect on for the whole document, which changes code as it is typed, such as a
 * lower case "i" becoming "I". A node decoration puts the attributes that turn them off on each code block's element.
 * Decorations are not part of the document, so they are not saved.
 */
export const codeCorrectionKey = new PluginKey('codeCorrection')

const OFF = { spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }

function decorate(doc) {
  const decorations = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'code_block') {
      decorations.push(Decoration.node(pos, pos + node.nodeSize, OFF))
      return false
    }
    return true
  })
  return DecorationSet.create(doc, decorations)
}

export function codeCorrectionPlugin() {
  return new Plugin({
    key: codeCorrectionKey,
    props: { decorations: state => decorate(state.doc) },
  })
}

/** Add the plugin to `view` if it does not have it. Safe to call repeatedly; the plugins already there keep their state. */
export function ensureInstalled(view) {
  if (codeCorrectionKey.get(view.state)) return
  view.updateState(view.state.reconfigure({ plugins: [codeCorrectionPlugin(), ...view.state.plugins] }))
}
