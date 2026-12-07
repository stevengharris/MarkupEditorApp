import { describe, it, expect } from 'vitest'
import { Schema, EditorState, EditorView, MU } from 'markupeditor'
import { MetadataView } from '../src/metadataview.js'
import { MetadataPlugin } from '../src/metadataplugin.js'
import { metadataPluginKey } from '../src/metadatapluginkey.js'

// Integration coverage for the real wiring shape (MetadataView +
// MetadataPlugin.createPlugin() + the code_block factory override),
// mirroring frontmatter-plugin.test.js. Doesn't exercise the top-level
// `metadataPlugin.install()` module-load wiring itself (keyed to
// MU.activeView(), an import-time side effect not practical to unit-test in
// isolation) -- hand-wires the same factory shape instead.

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { content: 'text*', group: 'block', toDOM: () => ['p', 0], parseDOM: [{ tag: 'p' }] },
    code_block: {
      content: 'text*', group: 'block', code: true,
      attrs: { language: { default: null } },
      toDOM: () => ['pre', ['code', 0]], parseDOM: [{ tag: 'pre' }]
    },
    text: {}
  }
})

function mountView(doc) {
  const plugin = new MetadataPlugin()
  const pmPlugin = plugin.createPlugin()
  const nodeViews = {
    code_block: plugin.makeCodeBlockFactory((node, view, getPos) => new MU.CodeView(node, view, getPos, null), null)
  }
  const state = EditorState.create({ schema, doc, plugins: [pmPlugin] })
  const container = document.body.appendChild(document.createElement('div'))
  const view = new EditorView(container, { state, nodeViews })
  return {
    view,
    plugin,
    pmPlugin,
    teardown: () => {
      view.destroy()
      container.remove()
    }
  }
}

function metadataDoc(text = 'title: X') {
  return schema.node('doc', null, [
    schema.node('code_block', { language: 'metadata' }, schema.text(text)),
    schema.node('paragraph', null, schema.text('body'))
  ])
}

function plainDoc() {
  return schema.node('doc', null, [
    schema.node('paragraph', null, schema.text('body')),
    schema.node('code_block', { language: 'swift' }, schema.text('let x = 1'))
  ])
}

describe('code_block factory', () => {
  it('constructs a MetadataView for a metadata-language block at position 0', () => {
    const { view, teardown } = mountView(metadataDoc())
    expect(view.nodeDOM(0).codeView).toBeInstanceOf(MetadataView)
    teardown()
  })

  it('constructs a plain CodeView for a metadata-language block NOT at position 0', () => {
    const doc = schema.node('doc', null, [
      schema.node('paragraph', null, schema.text('body')),
      schema.node('code_block', { language: 'metadata' }, schema.text('title: X'))
    ])
    const { view, teardown } = mountView(doc)
    const pos = doc.child(0).nodeSize
    expect(view.nodeDOM(pos).codeView).not.toBeInstanceOf(MetadataView)
    teardown()
  })

  it('constructs a plain CodeView for a non-metadata language at position 0', () => {
    const doc = plainDoc()
    const { view, teardown } = mountView(doc)
    const swiftPos = doc.child(0).nodeSize // the paragraph is child 0; swift block follows it
    expect(view.nodeDOM(swiftPos).codeView).not.toBeInstanceOf(MetadataView)
    teardown()
  })
})

describe('wrapForMetadataUpgrade -- deliberate bootstrap creation', () => {
  it('converting an existing position-0 code_block\'s language to "metadata" rebuilds it as a MetadataView', () => {
    const doc = schema.node('doc', null, [
      schema.node('code_block', null, schema.text('title: X')),
      schema.node('paragraph', null, schema.text('body'))
    ])
    const { view, teardown } = mountView(doc)
    expect(view.nodeDOM(0).codeView).not.toBeInstanceOf(MetadataView)

    const tr = view.state.tr.setNodeMarkup(0, undefined, { language: 'metadata' })
    view.dispatch(tr)

    expect(view.nodeDOM(0).codeView).toBeInstanceOf(MetadataView)
    teardown()
  })

  it('leaves a non-metadata language change on an ordinary block alone', () => {
    const doc = schema.node('doc', null, [
      schema.node('code_block', null, schema.text('let x = 1')),
      schema.node('paragraph', null, schema.text('body'))
    ])
    const { view, teardown } = mountView(doc)
    const tr = view.state.tr.setNodeMarkup(0, undefined, { language: 'swift' })
    view.dispatch(tr)
    expect(view.nodeDOM(0).codeView).not.toBeInstanceOf(MetadataView)
    expect(view.state.doc.firstChild.attrs.language).toBe('swift')
    teardown()
  })
})

describe('appendTransaction active guard', () => {
  it('reverts a language change away from metadata at position 0 within the same resulting state', () => {
    const { view, teardown } = mountView(metadataDoc())
    const tr = view.state.tr.setNodeMarkup(0, undefined, { language: 'html' })
    view.dispatch(tr)
    expect(view.state.doc.firstChild.attrs.language).toBe('metadata')
    teardown()
  })

  it('leaves the first block of a newly loaded document alone, even when it is not metadata', () => {
    const { view, teardown } = mountView(metadataDoc())
    const loaded = schema.node('doc', null, [
      schema.node('code_block', { language: 'html' }, schema.text('<img src="x">')),
      schema.node('paragraph', null, schema.text('body'))
    ])
    // A document load replaces the whole content and is kept out of the undo history.
    view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, loaded.content).setMeta('addToHistory', false))
    expect(view.state.doc.firstChild.attrs.language).toBe('html')
    teardown()
  })

  it('reverts even a "Language: none" conversion (null language)', () => {
    const { view, teardown } = mountView(metadataDoc())
    const tr = view.state.tr.setNodeMarkup(0, undefined, { language: null })
    view.dispatch(tr)
    expect(view.state.doc.firstChild.attrs.language).toBe('metadata')
    teardown()
  })

  it('leaves a language change on a non-position-0 block alone', () => {
    const doc = schema.node('doc', null, [
      schema.node('code_block', { language: 'metadata' }, schema.text('title: X')),
      schema.node('code_block', { language: 'swift' }, schema.text('let x = 1'))
    ])
    const { view, teardown } = mountView(doc)
    const secondPos = doc.child(0).nodeSize
    const tr = view.state.tr.setNodeMarkup(secondPos, undefined, { language: 'python' })
    view.dispatch(tr)
    expect(view.state.doc.lastChild.attrs.language).toBe('python')
    teardown()
  })

  it('does not prevent deleting the metadata block entirely', () => {
    const { view, teardown } = mountView(metadataDoc())
    const size = view.state.doc.firstChild.nodeSize
    const tr = view.state.tr.delete(0, size)
    view.dispatch(tr)
    expect(view.state.doc.firstChild.type.name).toBe('paragraph')
    teardown()
  })

  it('a MetadataView instance never observes the reverted-away language in update() -- the guard composes before NodeViews see it', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setNodeMarkup(0, undefined, { language: 'html' }))
    // Same instance survived (guard reverted within the same transaction, no factory reconsultation needed)
    expect(view.nodeDOM(0).codeView).toBe(instance)
    expect(instance.node.attrs.language).toBe('metadata')
    teardown()
  })
})

describe('checkAllPositions wiring through the real Plugin', () => {
  it('a metadata block pushed off position 0 by an inserted paragraph falls back to plain rendering', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance).toBeInstanceOf(MetadataView)

    const paragraph = schema.node('paragraph', null, schema.text('inserted first'))
    view.dispatch(view.state.tr.insert(0, paragraph))

    expect(instance.positionValid).toBe(false)
    expect(instance.dom.contains(instance.bar)).toBe(false)
    teardown()
  })
})

describe('collapse-state Plugin, wired through the real Plugin key', () => {
  it('resets to expanded on a whole-document-load-shaped transaction (addToHistory: false)', () => {
    const { view, teardown } = mountView(metadataDoc())
    view.dispatch(view.state.tr.setMeta(metadataPluginKey, { collapsed: true }))
    expect(metadataPluginKey.getState(view.state).collapsed).toBe(true)

    const loadTr = view.state.tr.setMeta('addToHistory', false)
    view.dispatch(loadTr)
    expect(metadataPluginKey.getState(view.state).collapsed).toBe(false)
    teardown()
  })
})
