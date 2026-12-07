import { describe, it, expect } from 'vitest'
import { Schema, EditorState, EditorView, MU, Plugin, Selection } from 'markupeditor'
import { MetadataView } from '../src/metadataview.js'
import { isMetadataLanguage } from 'markupeditor-plugin-kit/metadata'
import { metadataPluginKey } from '../src/metadatapluginkey.js'

// MetadataView unit coverage in isolation, via a hand-wired nodeViews
// factory plus a minimal stand-in for MetadataPlugin's own collapse-state
// Plugin (so toggleCollapsed()/syncCollapsedFromPluginState() have
// somewhere real to read/write) -- NOT through metadataplugin.js's real
// entry-point wiring (view.setProps + the appendTransaction guard), which
// metadata-plugin.test.js covers instead.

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

function collapseStatePlugin() {
  return new Plugin({
    key: metadataPluginKey,
    state: {
      init: () => ({ collapsed: false }),
      apply: (tr, value) => {
        const meta = tr.getMeta(metadataPluginKey)
        if (meta && typeof meta.collapsed === 'boolean') return { collapsed: meta.collapsed }
        return value
      }
    },
    view: () => ({ update: () => MetadataView.syncAllCollapsedState() })
  })
}

function metadataDoc(text = 'title: My Post\nauthor: Steve') {
  return schema.node('doc', null, [
    schema.node('code_block', { language: 'metadata' }, text ? schema.text(text) : undefined),
    schema.node('paragraph', null, schema.text('body'))
  ])
}

function mountView(doc) {
  const nodeViews = {
    code_block: (node, view, getPos) => {
      if (isMetadataLanguage(node.attrs.language) && getPos() === 0) return new MetadataView(node, view, getPos, null)
      return new MU.CodeView(node, view, getPos, null)
    }
  }
  const state = EditorState.create({ schema, doc, plugins: [collapseStatePlugin()] })
  const container = document.body.appendChild(document.createElement('div'))
  const view = new EditorView(container, { state, nodeViews })
  return {
    view,
    teardown: () => {
      view.destroy()
      container.remove()
    }
  }
}

const press = (el, init = {}) => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...init }))
const isCollapsed = (instance) => instance.content.classList.contains('metadata-content-collapsed')

describe('MetadataView structure', () => {
  it('shows the YAML as editable source, with no table or Table/Source buttons', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance).toBeInstanceOf(MetadataView)
    expect(instance.mode).toBe('source')
    expect(instance.contentDOM.textContent).toBe('title: My Post\nauthor: Steve')
    expect(instance.dom.querySelector('.metadata-table')).toBeNull()
    expect(instance.dom.querySelector('button')).toBeNull()
    teardown()
  })

  it('labels the bar "Metadata"', () => {
    const { view, teardown } = mountView(metadataDoc())
    expect(view.nodeDOM(0).codeView.label.textContent).toBe('Metadata')
    teardown()
  })

  it('never shows the inherited Language tab -- setActive is suppressed entirely', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.setActive(true)
    expect(instance.dom.contains(instance.tab)).toBe(false)
    teardown()
  })

  // WebKit cannot start a selection (Select All) ahead of a non-editable element that is the
  // first thing in the first block, so the editable content must precede the bar in the DOM.
  it('places the editable content before the non-editable bar', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance.dom.firstElementChild).toBe(instance.content)
    expect(instance.content.firstElementChild).toBe(instance.contentDOM)
    expect(instance.dom.contains(instance.bar)).toBe(true)
    expect(Boolean(instance.content.compareDocumentPosition(instance.bar) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    teardown()
  })

  it('keeps the source text after a content update', () => {
    const { view, teardown } = mountView(metadataDoc('title: A'))
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.insertText(' edited', 9))
    expect(view.nodeDOM(0).codeView).toBe(instance)
    expect(instance.node.textContent).toBe('title: A edited')
    expect(instance.contentDOM.textContent).toBe('title: A edited')
    teardown()
  })
})

describe('MetadataView collapse/expand', () => {
  it('defaults to expanded', () => {
    const { view, teardown } = mountView(metadataDoc())
    expect(isCollapsed(view.nodeDOM(0).codeView)).toBe(false)
    teardown()
  })

  it('clicking the bar toggles collapsed, and clicking again reopens it', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView

    press(instance.bar)
    expect(isCollapsed(instance)).toBe(true)
    expect(instance.disclosure.classList.contains('metadata-disclosure-collapsed')).toBe(true)

    press(instance.bar)
    expect(isCollapsed(instance)).toBe(false)
    teardown()
  })

  it('collapsing does not change the document', () => {
    const { view, teardown } = mountView(metadataDoc())
    const before = view.state.doc
    press(view.nodeDOM(0).codeView.bar)
    expect(view.state.doc.eq(before)).toBe(true)
    teardown()
  })
})

describe('MetadataView position-0 enforcement', () => {
  it('renders as an ordinary code block (no bar) once no longer at position 0', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance.dom.contains(instance.bar)).toBe(true)

    view.dispatch(view.state.tr.insert(0, schema.node('paragraph', null, schema.text('first'))))
    MetadataView.checkAllPositions()

    expect(instance.positionValid).toBe(false)
    expect(instance.dom.contains(instance.bar)).toBe(false)
    expect(instance.dom.contains(instance.content)).toBe(false)
    expect(instance.dom.contains(instance.contentDOM)).toBe(true)
    expect(instance.dom.classList.contains('metadata-block')).toBe(false)
    teardown()
  })

  it('is idempotent -- calling checkAllPositions again after already-forced is a no-op', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.insert(0, schema.node('paragraph', null, schema.text('first'))))
    MetadataView.checkAllPositions()
    expect(() => MetadataView.checkAllPositions()).not.toThrow()
    expect(instance.positionValid).toBe(false)
    teardown()
  })

  it('a displaced instance no longer responds to bar clicks', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.insert(0, schema.node('paragraph', null, schema.text('first'))))
    MetadataView.checkAllPositions()

    instance.toggleCollapsed()

    expect(metadataPluginKey.getState(view.state).collapsed).toBe(false)
    teardown()
  })
})

describe('a click that opens the context menu', () => {
  it.each([['the right button', { button: 2 }], ['a Control click', { button: 0, ctrlKey: true }]])('with %s changes nothing', (_, init) => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)))
    const selection = view.state.selection

    press(instance.bar, init)

    expect(view.state.selection).toBe(selection)
    expect(isCollapsed(instance)).toBe(false)
    teardown()
  })
})
