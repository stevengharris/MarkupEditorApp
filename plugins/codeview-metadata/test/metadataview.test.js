import { describe, it, expect } from 'vitest'
import { Schema, EditorState, EditorView, MU, Plugin, NodeSelection, TextSelection, Selection } from 'markupeditor'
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

function selectionSyncPlugin() {
  return new Plugin({
    view: () => ({ update: (v) => MetadataView.syncAllSelectedState(v.state) })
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
  const state = EditorState.create({ schema, doc, plugins: [collapseStatePlugin(), selectionSyncPlugin()] })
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

describe('MetadataView defaults', () => {
  it('defaults to Table mode, opposite of HTMLFrontMatterView', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance).toBeInstanceOf(MetadataView)
    expect(instance.mode).toBe('table')
    teardown()
  })

  it('hides the raw Source content on initial construction, not just after a later mode switch', () => {
    // setMode's own "already there" short-circuit must not skip the initial DOM class
    // application -- a freshly constructed instance must not show raw Source text
    // underneath the Table view.
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance.contentDOM.classList.contains('metadata-hidden-code')).toBe(true)
    expect(instance.tableContainer.style.display).not.toBe('none')
    teardown()
  })

  it('renders one row per metadata key in Table mode, as grid cells sharing one column width', () => {
    const { view, teardown } = mountView(metadataDoc('title: My Post\nauthor: Steve'))
    const instance = view.nodeDOM(0).codeView
    const keys = instance.tableContainer.querySelectorAll('.metadata-table-key')
    const values = instance.tableContainer.querySelectorAll('.metadata-table-value')
    expect(keys.length).toBe(2)
    expect(values.length).toBe(2)
    expect(keys[0].textContent).toBe('title')
    expect(values[0].textContent).toBe('My Post')
    expect(keys[1].textContent).toBe('author')
    expect(values[1].textContent).toBe('Steve')
    // The second row's cells carry the border/stripe markers that visually
    // separate rows within the shared grid; the first row's don't.
    expect(keys[0].classList.contains('metadata-table-row-border')).toBe(false)
    expect(keys[1].classList.contains('metadata-table-row-border')).toBe(true)
    expect(keys[1].classList.contains('metadata-table-striped')).toBe(true)
    teardown()
  })

  it('shows parsed values in Table mode: quotes stripped, list items joined, block-sequence items listed', () => {
    const { view, teardown } = mountView(metadataDoc('title: "A: B"\nsubject: [a, "c, d"]\nkeywords:\n  - x\n  - y'))
    const instance = view.nodeDOM(0).codeView
    const values = instance.tableContainer.querySelectorAll('.metadata-table-value')
    expect(Array.from(values, (el) => el.textContent)).toEqual(['A: B', 'a, c, d', 'x, y'])
    teardown()
  })

  it('keeps a key\'s typed case in Table mode', () => {
    const { view, teardown } = mountView(metadataDoc('Title: X'))
    const instance = view.nodeDOM(0).codeView
    expect(instance.tableContainer.querySelector('.metadata-table-key').textContent).toBe('Title')
    teardown()
  })

  it('shows an empty-state placeholder, not a broken empty table, for an empty block', () => {
    const { view, teardown } = mountView(metadataDoc(''))
    const instance = view.nodeDOM(0).codeView
    expect(instance.tableContainer.classList.contains('metadata-table-empty')).toBe(true)
    expect(instance.tableContainer.textContent).toBe('No metadata')
    teardown()
  })

  it('Source tab switches to the editable contentDOM and hides Table', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.sourceTab.dispatchEvent(new Event('mousedown', { bubbles: true }))
    expect(instance.mode).toBe('source')
    expect(instance.contentDOM.classList.contains('metadata-hidden-code')).toBe(false)
    expect(instance.tableContainer.style.display).toBe('none')
    teardown()
  })

  it('never shows the inherited Language tab -- setActive is suppressed entirely', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.setActive(true)
    expect(instance.dom.contains(instance.tab)).toBe(false)
    teardown()
  })
})

describe('MetadataView collapse/expand', () => {
  it('defaults to expanded', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)
    teardown()
  })

  it('clicking the bar toggles collapsed, and clicking again reopens it', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView

    instance.bar.dispatchEvent(new Event('mousedown', { bubbles: true }))
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(true)
    expect(instance.disclosure.classList.contains('metadata-disclosure-collapsed')).toBe(true)

    instance.bar.dispatchEvent(new Event('mousedown', { bubbles: true }))
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)
    teardown()
  })

  it('clicking Source while collapsed expands and switches to Source, not a silent no-op', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.bar.dispatchEvent(new Event('mousedown', { bubbles: true })) // collapse first
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(true)

    instance.sourceTab.dispatchEvent(new Event('mousedown', { bubbles: true }))

    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)
    expect(instance.mode).toBe('source')
    teardown()
  })

  it('clicking Table while collapsed expands and switches to Table', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.bar.dispatchEvent(new Event('mousedown', { bubbles: true })) // collapse first
    instance.sourceTab.dispatchEvent(new Event('mousedown', { bubbles: true })) // switch away from Table too

    instance.bar.dispatchEvent(new Event('mousedown', { bubbles: true })) // re-collapse
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(true)
    instance.tableTab.dispatchEvent(new Event('mousedown', { bubbles: true }))

    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)
    expect(instance.mode).toBe('table')
    teardown()
  })

  it('clicking Table/Source while already expanded does not re-collapse afterward', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)

    instance.sourceTab.dispatchEvent(new Event('mousedown', { bubbles: true }))

    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)
    teardown()
  })
})

describe('MetadataView DOM order', () => {
  // WebKit cannot start a selection (Select All) ahead of a non-editable element that is the
  // first thing in the first block, so the editable content must precede the bar in the DOM.
  it('places the editable content before the non-editable bar', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView

    expect(instance.dom.firstElementChild).toBe(instance.content)
    expect(instance.content.firstElementChild).toBe(instance.contentDOM)
    expect(instance.dom.contains(instance.bar)).toBe(true)
    expect(instance.content.compareDocumentPosition(instance.bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    teardown()
  })

})

describe('MetadataView position-0 enforcement', () => {
  it('renders as an ordinary code block (no bar, no Table/Source) once no longer at position 0', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView

    // Simulate MetadataPlugin's checkAllPositions() observing a displaced instance --
    // getPos() now reports something other than 0 (a preceding sibling was inserted).
    instance.getPos = () => 1
    MetadataView.checkAllPositions()

    expect(instance.positionValid).toBe(false)
    expect(instance.dom.contains(instance.bar)).toBe(false)
    expect(instance.dom.contains(instance.content)).toBe(false)
    expect(instance.contentDOM.classList.contains('metadata-hidden-code')).toBe(false)
    teardown()
  })

  it('is idempotent -- calling checkAllPositions again after already-forced is a no-op', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.getPos = () => 1
    MetadataView.checkAllPositions()
    MetadataView.checkAllPositions()
    expect(instance.positionValid).toBe(false)
    teardown()
  })

  it('a displaced instance no longer responds to bar clicks', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    instance.getPos = () => 1
    MetadataView.checkAllPositions()
    instance.toggleCollapsed()
    // No bar to click in the DOM any more, but guard the method itself too.
    expect(instance.dom.contains(instance.bar)).toBe(false)
    teardown()
  })
})

describe('MetadataView content updates while in Table mode', () => {
  it('keeps Source hidden after a content update, even though super.update() overwrites contentDOM.className', () => {
    // syncLanguageClass() does a full `className = ...` overwrite, not additive, so
    // HIDDEN_CODE_CLASS must be re-applied after every content update.
    const { view, teardown } = mountView(metadataDoc('title: X'))
    const instance = view.nodeDOM(0).codeView
    expect(instance.contentDOM.classList.contains('metadata-hidden-code')).toBe(true)

    const tr = view.state.tr.insertText('Y', 1, 1)
    view.dispatch(tr)

    expect(view.nodeDOM(0).codeView).toBe(instance) // same instance, went through update() not reconstruction
    expect(instance.contentDOM.classList.contains('metadata-hidden-code')).toBe(true)
    teardown()
  })

  it('re-renders Table with the updated content after a text change', () => {
    const { view, teardown } = mountView(metadataDoc('title: X'))
    const instance = view.nodeDOM(0).codeView
    const textEnd = 1 + 'title: X'.length // end of the code_block's text content
    view.dispatch(view.state.tr.insertText('Y', textEnd, textEnd)) // "title: X" -> "title: XY"
    const rows = instance.tableContainer.querySelectorAll('.metadata-table-value')
    expect(rows[0].textContent).toBe('XY')
    teardown()
  })
})

describe('MetadataView selection outline', () => {
  // Driven directly from live selection state (a real NodeSelection wrapping the
  // block), not from setActive/codeLanguageTabPlugin -- CodeView's own doc comment
  // says code_block selection is "a TextSelection inside its content, never a
  // NodeSelection", so that mechanism never fires for the selection kind landing
  // on a Table-mode block now creates (MetadataPlugin.handleMetadataArrowKey).
  it('shows a selected outline on the whole block (dom), not just the table, when NodeSelection-selected in Table mode', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    expect(instance.dom.classList.contains('metadata-selected')).toBe(true)

    // Moving selection elsewhere (an ordinary TextSelection, not on this block) clears it.
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, view.state.doc.content.size)))
    expect(instance.dom.classList.contains('metadata-selected')).toBe(false)
    teardown()
  })

  it('does not show the outline in Source mode even when NodeSelection-selected', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    instance.setMode(false) // Source
    expect(instance.dom.classList.contains('metadata-selected')).toBe(false)
    teardown()
  })

  it('moves the outline back when switching modes while still selected', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    expect(instance.dom.classList.contains('metadata-selected')).toBe(true)
    instance.setMode(false) // Source
    expect(instance.dom.classList.contains('metadata-selected')).toBe(false)
    instance.setMode(true) // back to Table
    expect(instance.dom.classList.contains('metadata-selected')).toBe(true)
    teardown()
  })
})

describe('MetadataView mode tabs', () => {
  // The Table and Source buttons belong to the block while it is selected or holds the caret,
  // as the other codeviews' tabs do. They are not offered while the selection is elsewhere.
  // The buttons stay in the bar and are hidden, so the bar keeps its height and the document below does not move.
  const hasTabs = (instance) => instance.bar.contains(instance.tableTab) && instance.bar.contains(instance.sourceTab) &&
    !instance.bar.classList.contains('metadata-tabs-hidden')
  const lacksTabs = (instance) => instance.bar.contains(instance.tableTab) && instance.bar.contains(instance.sourceTab) &&
    instance.bar.classList.contains('metadata-tabs-hidden')
  const moveToBody = (view) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, view.state.doc.content.size - 1)))

  it('has no tabs when the selection is outside the block', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    moveToBody(view)
    expect(lacksTabs(instance)).toBe(true)
    teardown()
  })

  it('shows the tabs when the block is NodeSelection-selected', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    moveToBody(view)
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    expect(hasTabs(instance)).toBe(true)
    teardown()
  })

  it('shows the tabs when the caret is inside the block', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    moveToBody(view)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3)))
    expect(hasTabs(instance)).toBe(true)
    teardown()
  })

  it('removes the tabs when the selection leaves the block', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    expect(hasTabs(instance)).toBe(true)
    moveToBody(view)
    expect(lacksTabs(instance)).toBe(true)
    teardown()
  })

  it('has the tabs from the start when the document opens with the block selected', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    expect(view.state.selection.from).toBeLessThanOrEqual(1)
    expect(hasTabs(instance)).toBe(true)
    teardown()
  })

  it('keeps the tabs after a tab click, and the click still expands a collapsed block', () => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    view.dispatch(view.state.tr.setMeta(metadataPluginKey, { collapsed: true }))
    instance.sourceTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    expect(metadataPluginKey.getState(view.state).collapsed).toBe(false)
    expect(instance.mode).toBe('source')
    expect(hasTabs(instance)).toBe(true)
    teardown()
  })
})

describe('a click that opens the context menu', () => {
  it.each([['the right button', { button: 2 }], ['a Control click', { button: 0, ctrlKey: true }]])('with %s changes nothing', (_, init) => {
    const { view, teardown } = mountView(metadataDoc())
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)))
    const selection = view.state.selection

    instance.bar.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...init }))

    expect(view.state.selection).toBe(selection)
    expect(instance.content.classList.contains('metadata-content-collapsed')).toBe(false)
    teardown()
  })
})

describe('selectRenderedBlock', () => {
  function mounted() {
    const { view, teardown } = mountView(metadataDoc())
    view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)))
    return { view, teardown, instance: view.nodeDOM(0).codeView }
  }

  it('selects the whole block while the table shows', () => {
    const { view, teardown, instance } = mounted()

    expect(instance.selectRenderedBlock()).toBe(true)

    expect(view.state.selection).toBeInstanceOf(NodeSelection)
    expect(view.state.selection.from).toBe(0)
    teardown()
  })

  it.each([
    ['while Source shows', (instance) => instance.setMode(false)],
    ['once the block is no longer first', (instance) => instance.forcePlainOnly()]
  ])('changes nothing %s', (_, leave) => {
    const { view, teardown, instance } = mounted()
    leave(instance)
    const selection = view.state.selection

    expect(instance.selectRenderedBlock()).toBe(false)

    expect(view.state.selection).toBe(selection)
    teardown()
  })
})
