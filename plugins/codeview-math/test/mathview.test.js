import { describe, it, expect, vi } from 'vitest'
import { Schema, EditorState, EditorView, MU, Selection } from 'markupeditor'
import { MathView, isMathLanguage } from '../src/mathview.js'

// MathView unit coverage in isolation, via a hand-wired nodeViews factory
// — NOT through markupeditor-math.js's real entry-point wiring
// (view.setProps + the language-aware factory override), which
// math-plugin.test.js covers instead. Broader integration coverage
// (arrow-key/delete/copy/paste atomic-hop, the OS theme listener actually
// firing forceRerenderAll, multiple math blocks via the real factory)
// also lives there.

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: {
      content: 'text*', group: 'block',
      toDOM: () => ['p', 0], parseDOM: [{ tag: 'p' }]
    },
    code_block: {
      content: 'text*', group: 'block', code: true,
      attrs: { language: { default: null } },
      toDOM: () => ['pre', ['code', 0]], parseDOM: [{ tag: 'pre' }]
    },
    text: {}
  }
})

function codeBlockDoc(text, language) {
  return schema.node('doc', null, [
    schema.node('code_block', { language }, text ? schema.text(text) : undefined)
  ])
}

function settleAnimationFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

function mountView(doc, { render, reportError } = {}) {
  const nodeViews = {
    code_block: (node, view, getPos) => {
      if (isMathLanguage(node.attrs.language)) {
        return new MathView(node, view, getPos, null, { render, reportError })
      }
      return new MU.CodeView(node, view, getPos, null)
    }
  }
  const state = EditorState.create({ schema, doc })
  const container = document.body.appendChild(document.createElement('div'))
  const view = new EditorView(container, { state, nodeViews })
  return {
    view,
    teardown: async () => {
      await settleAnimationFrame()
      view.destroy()
      container.remove()
    }
  }
}

describe('MathView defaults', () => {
  it('a non-empty math block attempts Equation by default and paints the resolved SVG', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })

    const instance = view.nodeDOM(0).codeView
    expect(instance).toBeInstanceOf(MathView)
    expect(instance.mode).toBe('equation')
    expect(instance.equationContainer.className).toBe('math-equation')
    expect(instance.equationContainer.innerHTML).toBe('<svg>ok</svg>')
    expect(render).toHaveBeenCalledTimes(1)
    expect(render).toHaveBeenCalledWith('x^2 + y^2')

    await teardown()
  })

  it('an empty math block stays on Source and never attempts a render', async () => {
    const doc = codeBlockDoc('', 'math')
    const render = vi.fn()
    const { view, teardown } = mountView(doc, { render })

    const instance = view.nodeDOM(0).codeView
    expect(instance.mode).toBe('source')
    expect(render).not.toHaveBeenCalled()
    expect(instance.equationContainer.isConnected).toBe(false)

    await teardown()
  })
})

describe('tab click / mode switching', () => {
  it('toggles mode synchronously (no transaction) and is a no-op on the already-active tab', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    instance.setActive(true)

    expect(instance.mode).toBe('equation')
    instance.sourceTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    expect(instance.mode).toBe('source') // synchronous, before the render promise ever settles
    expect(instance.sourceTab.classList.contains('math-mode-toggle-active')).toBe(true)
    expect(instance.equationTab.classList.contains('math-mode-toggle-active')).toBe(false)

    // Clicking the already-active Source tab again: explicit SET semantics,
    // not a toggle — must stay on Source, not flip back to Equation.
    instance.sourceTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    expect(instance.mode).toBe('source')

    await teardown()
  })

  it('appends the equation box on switch to Equation and removes it on switch to Source', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    instance.setActive(true)
    // classList.contains, not an exact className match — selected AND in
    // Equation mode also carries math-equation-selected (paintEquation no
    // longer clobbers it, see the class-clobbering fix).
    await vi.waitFor(() => expect(instance.equationContainer.classList.contains('math-equation')).toBe(true))
    expect(instance.equationContainer.classList.contains('math-equation-selected')).toBe(true)
    expect(instance.equationContainer.isConnected).toBe(true)
    expect(instance.contentDOM.classList.contains('math-hidden-code')).toBe(true)

    instance.sourceTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    expect(instance.equationContainer.isConnected).toBe(false)
    expect(instance.contentDOM.classList.contains('math-hidden-code')).toBe(false)

    await teardown()
  })
})

describe('selection-gated tab/dom visibility', () => {
  it('Source/Equation tabs are only DOM children of dom while active', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView

    expect(instance.sourceTab.isConnected).toBe(false)
    expect(instance.equationTab.isConnected).toBe(false)

    instance.setActive(true)
    expect(instance.sourceTab.isConnected).toBe(true)
    expect(instance.equationTab.isConnected).toBe(true)

    instance.setActive(false)
    expect(instance.sourceTab.isConnected).toBe(false)
    expect(instance.equationTab.isConnected).toBe(false)

    await teardown()
  })

  it('attaches below the block when there is no room above, matching the Language tab\'s own behavior', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView

    instance.dom.getBoundingClientRect = () => ({ top: 0, bottom: 20, left: 0, right: 0, width: 0, height: 20, x: 0, y: 0, toJSON() { return this } })
    instance.setActive(true)

    expect(instance.sourceTab.classList.contains('math-mode-toggle-below')).toBe(true)
    expect(instance.equationTab.classList.contains('math-mode-toggle-below')).toBe(true)

    await teardown()
  })
})

describe('render caching on edit', () => {
  it('editing while Equation is showing re-renders with the fresh text', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>v1</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))

    render.mockReturnValue('<svg>v2</svg>')
    view.dispatch(view.state.tr.insertText('X', 1))

    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(2))
    expect(render.mock.calls[1][0]).toBe('Xx^2 + y^2')
    await vi.waitFor(() => expect(instance.equationContainer.innerHTML).toBe('<svg>v2</svg>'))

    await teardown()
  })

  it('editing while Source is showing does not re-render', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))
    instance.setMode(true) // Source
    expect(render).toHaveBeenCalledTimes(1)

    view.dispatch(view.state.tr.insertText('X', 1))
    expect(instance.mode).toBe('source')
    expect(render).toHaveBeenCalledTimes(1) // still not re-triggered

    // Switching back to Equation now picks up the edited text.
    instance.setMode(false)
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(2))
    expect(render.mock.calls[1][0]).toBe('Xx^2 + y^2')

    await teardown()
  })

  it('does not re-render unchanged content when switching modes back and forth', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))

    instance.setMode(true)
    instance.setMode(false)
    expect(render).toHaveBeenCalledTimes(1) // cache still valid, no new attempt

    await teardown()
  })
})

describe('render error handling', () => {
  it('falls back to Source when the render throws, and reports the error exactly once', async () => {
    const doc = codeBlockDoc('\\frac{1', 'math')
    const render = vi.fn(() => { throw new Error('Missing close brace') })
    const reportError = vi.fn()
    const { view, teardown } = mountView(doc, { render, reportError })
    const instance = view.nodeDOM(0).codeView

    expect(instance.mode).toBe('source')
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledWith('MathRenderError', 'Missing close brace', '\\frac{1', true)

    instance.setMode(false)
    expect(instance.mode).toBe('source')
    expect(instance.equationContainer.isConnected).toBe(false)
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(render).toHaveBeenCalledTimes(1)

    await teardown()
  })
})

// markupeditor-base's own emptyCodeBlockPlaceholderPlugin (a decoration-era
// "never truly empty" workaround) was removed entirely in commit e09d649
// once CodeView's own tab proved safe without it (verified there by a real
// caret-placement test, test/codeview.test.js). It no longer exists in
// markupeditor-base at all, so there is nothing left for math to rely on
// — this closes that question for MathView the same way.
describe('empty block: native caret placement with no separator workaround', () => {
  it('a genuinely empty math block, tabs active, gets correct native caret placement and stays typeable', async () => {
    const doc = schema.node('doc', null, [
      schema.node('paragraph', null, schema.text('hello')),
      schema.node('code_block', { language: 'math' }, undefined)
    ])
    const render = vi.fn()
    const { view, teardown } = mountView(doc, { render })

    const blockPos = doc.child(0).nodeSize
    const instance = view.nodeDOM(blockPos).codeView
    instance.setActive(true)
    view.focus()
    view.dispatch(view.state.tr.setSelection(view.state.selection.constructor.near(view.state.doc.resolve(blockPos + 1))))

    const domSel = view.root.getSelection()
    expect(domSel.focusNode?.nodeName).toBe('CODE')
    expect(domSel.focusOffset).toBe(0)
    expect(instance.contentDOM.innerHTML).toBe('<br class="ProseMirror-trailingBreak">')
    expect(view.dom.querySelector('.ProseMirror-separator')).toBeNull()

    view.dispatch(view.state.tr.insertText('x', view.state.selection.from))
    expect(view.state.doc.lastChild.textContent).toBe('x')
    expect(render).not.toHaveBeenCalled() // still never attempted while empty

    await teardown()
  })
})

// Real bug found in manual verification: the
// Language dialog can change node.attrs.language on the SAME node identity
// without ProseMirror rebuilding the NodeView on its own (it calls
// update() on the existing instance instead) — MathView kept its
// Source/Equation tabs and equation box forever after language was cleared,
// since update() always returned true regardless of what language became.
describe('language changed away from math via the Language dialog', () => {
  it('the NodeView is rebuilt as a plain CodeView, with no Source/Equation tabs and no equation box left over', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))

    const blockPos = 0
    const before = view.nodeDOM(blockPos).codeView
    before.setActive(true)
    expect(before).toBeInstanceOf(MathView)

    view.dispatch(view.state.tr.setNodeAttribute(blockPos, 'language', null))

    const after = view.nodeDOM(blockPos).codeView
    expect(after).not.toBeInstanceOf(MathView)
    expect(after).toBeInstanceOf(MU.CodeView)
    expect(after.dom.querySelector('.math-mode-toggle')).toBeNull()
    expect(after.dom.querySelector('.math-equation')).toBeNull()
    expect(after.dom.querySelector('.math-placeholder')).toBeNull()

    await teardown()
  })

  it('changing language to a different non-empty language also rebuilds away from MathView', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))

    view.dispatch(view.state.tr.setNodeAttribute(0, 'language', 'javascript'))

    expect(view.nodeDOM(0).codeView).not.toBeInstanceOf(MathView)

    await teardown()
  })
})

// Real bug found in manual verification: create an
// empty math block (selected, so setActive(true) already ran once while
// it was still empty/Source), paste real equation source into it, switch to
// Equation — the equation rendered but showed no selection border.
// codeLanguageOverlayPlugin (markupeditor-base) only calls setActive when
// the SELECTED INSTANCE itself changes; staying selected inside the same
// block the whole time means setActive is never called again, so a mode
// change that happens afterward had nothing re-deriving the border class
// from the CURRENT mode — it was permanently stuck at whatever this.mode
// was the one time setActive(true) actually ran.
describe('selection border stays correct across a mode change without setActive being re-called', () => {
  it('pasting content into an empty, already-selected block then switching to Equation shows the selected border', async () => {
    const doc = codeBlockDoc('', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView

    instance.setActive(true) // selected while still empty/Source
    expect(instance.equationContainer.classList.contains('math-equation-selected')).toBe(false)

    // Paste-equivalent: insert real content without ever calling setActive
    // again (matching codeLanguageOverlayPlugin's own same-instance skip).
    view.dispatch(view.state.tr.insertText('x^2 + y^2', 1))
    instance.setMode(false) // user clicks Equation
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))

    expect(instance.mode).toBe('equation')
    expect(instance.isActive).toBe(true)
    expect(instance.equationContainer.classList.contains('math-equation-selected')).toBe(true)

    await teardown()
  })

  it('the border is removed on deselect and does not come back until reselected', async () => {
    const doc = codeBlockDoc('x^2 + y^2', 'math')
    const render = vi.fn().mockReturnValue('<svg>ok</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))

    instance.setActive(true)
    expect(instance.equationContainer.classList.contains('math-equation-selected')).toBe(true)

    instance.setActive(false)
    expect(instance.equationContainer.classList.contains('math-equation-selected')).toBe(false)

    await teardown()
  })
})

// Real bug found in manual verification: replacing
// the whole content of an already-Equation-mode block (matching what
// wrapPasteCodeForEquation, markupeditor-math.js, does for a native macOS
// paste) re-renders the equation correctly but leaves the OLD source text
// visible alongside it. math-hidden-code is only ever (re)applied inside
// syncModeClasses(), called from setMode() -- which never runs here, since
// mode was already 'equation' before AND after the content change.
describe('content replaced entirely while already in Equation mode (e.g. paste over a selected equation)', () => {
  it('the source text stays hidden after the content-replacing transaction, without any setMode call', async () => {
    const doc = codeBlockDoc('pie title old', 'math')
    const render = vi.fn().mockReturnValue('<svg>old</svg>')
    const { view, teardown } = mountView(doc, { render })
    const instance = view.nodeDOM(0).codeView
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1))
    expect(instance.contentDOM.classList.contains('math-hidden-code')).toBe(true)

    render.mockReturnValue('<svg>new</svg>')
    // Whole-content replace, matching wrapPasteCodeForEquation's own
    // tr.replaceWith -- NOT setMode, NOT a splice.
    view.dispatch(view.state.tr.replaceWith(1, view.state.doc.firstChild.nodeSize - 1, view.state.schema.text('gitGraph new')))

    expect(instance.mode).toBe('equation') // unchanged throughout
    expect(instance.contentDOM.classList.contains('math-hidden-code')).toBe(true)
    await vi.waitFor(() => expect(instance.equationContainer.innerHTML).toBe('<svg>new</svg>'))

    await teardown()
  })
})

describe('a click that opens the context menu', () => {
  it.each([['the right button', { button: 2 }], ['a Control click', { button: 0, ctrlKey: true }]])('with %s changes nothing', async (_, init) => {
    const { view, teardown } = mountView(schema.node('doc', null, [schema.node('code_block', { language: 'math' }, schema.text('x^2 + y^2')), schema.node('paragraph', null, schema.text('body'))]), { render: vi.fn().mockReturnValue('<svg>ok</svg>') })
    const instance = view.nodeDOM(0).codeView
    view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)))
    const selection = view.state.selection

    instance.equationContainer.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...init }))

    expect(view.state.selection).toBe(selection)
    await teardown()
  })
})

describe('selectRenderedBlock', () => {
  function mounted() {
    const { view, teardown } = mountView(schema.node('doc', null, [schema.node('code_block', { language: 'math' }, schema.text('x^2 + y^2')), schema.node('paragraph', null, schema.text('body'))]), { render: vi.fn().mockReturnValue('<svg>ok</svg>') })
    view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)))
    return { view, teardown, instance: view.nodeDOM(0).codeView }
  }

  it('selects the block while the equation shows', async () => {
    const { view, teardown, instance } = mounted()

    expect(instance.selectRenderedBlock()).toBe(true)

    expect([view.state.selection.from, view.state.selection.to]).toEqual([1, 1])
    await teardown()
  })

  it('changes nothing while Source shows', async () => {
    const { view, teardown, instance } = mounted()
    instance.setMode(true)
    const selection = view.state.selection

    expect(instance.selectRenderedBlock()).toBe(false)

    expect(view.state.selection).toBe(selection)
    await teardown()
  })
})
