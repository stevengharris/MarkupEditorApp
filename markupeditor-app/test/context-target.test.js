import { describe, test, expect, afterEach, vi } from 'vitest'
import { MU, EditorState, EditorView, NodeSelection, TextSelection } from 'markupeditor'
import { contextTarget, installContextTargetReporting, selectContextLink, editContextLink, removeContextLink, goToHeading } from '../src/context-target.js'
import { suggestionsPlugin, planProposals, suggestionsKey, getSuggestions } from '../src/suggestions.js'
import { describeBlocks } from '../src/doc-blocks.js'

const { schema } = MU

const text = (value, ...marks) => schema.text(value, marks)
const paragraph = (...children) => schema.nodes.paragraph.create(null, children)
const link = schema.marks.link.create({ href: 'https://example.com/page' })
const image = schema.nodes.image.create({ src: 'picture.png' })
const cell = (value) => schema.nodes.table_cell.create(null, [paragraph(text(value))])
const table = schema.nodes.table.create(null, [schema.nodes.table_row.create(null, [cell('first'), cell('second')])])

let view, host

function mount(...blocks) {
  host = document.body.appendChild(document.createElement('div'))
  const state = EditorState.create({ doc: schema.nodes.doc.create(null, blocks), plugins: [suggestionsPlugin()] })
  view = new EditorView(host, { state })
  return view
}

const nothing = { area: 'document', link: null, image: false, table: false, suggestion: false, selection: false, codeBlock: false, diagram: null }

afterEach(() => {
  view?.destroy()
  host?.remove()
  view = host = undefined
  delete window.webkit
  vi.restoreAllMocks()
})

describe('contextTarget', () => {
  test('reports nothing special for plain text', () => {
    mount(paragraph(text('plain words')))
    expect(contextTarget(view, view.dom.querySelector('p'))).toEqual(nothing)
  })

  test('reports the address of a link', () => {
    mount(paragraph(text('a '), text('linked', link)))
    expect(contextTarget(view, view.dom.querySelector('a'))).toEqual({ ...nothing, link: 'https://example.com/page' })
  })

  test('reports a table cell', () => {
    mount(table)
    expect(contextTarget(view, view.dom.querySelector('td p'))).toEqual({ ...nothing, table: true })
  })

  test('selects an image that is clicked', () => {
    mount(paragraph(text('before ')), paragraph(image))
    const target = contextTarget(view, view.dom.querySelector('img[src="picture.png"]'))
    expect(target).toEqual({ ...nothing, image: true, selection: true })
    expect(view.state.selection).toBeInstanceOf(NodeSelection)
    expect(view.state.selection.node.attrs.src).toBe('picture.png')
  })

  test.each([
    ['struck text', '.suggestion-old'],
    ['replacement button', '.suggestion-new button']
  ])('selects the whole suggestion when its %s is clicked', (_, selector) => {
    mount(paragraph(text('the cat sat')))
    const expected = describeBlocks(view.state.doc, { from: 0, to: 1 }).blocks[0].hash
    const plan = planProposals(view.state, [{ block: 0, expected, find: 'cat', replace: 'dog' }], [])
    view.dispatch(view.state.tr.setMeta(suggestionsKey, { add: plan.proposals }))
    const [pending] = getSuggestions(view.state).pending

    const target = contextTarget(view, view.dom.querySelector(selector))

    expect(target).toEqual({ ...nothing, suggestion: true, selection: true })
    expect([view.state.selection.from, view.state.selection.to]).toEqual([pending.from, pending.to])
  })

  test('reports an existing text selection and leaves it alone', () => {
    mount(paragraph(text('some words')))
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 5)))
    expect(contextTarget(view, view.dom.querySelector('p'))).toEqual({ ...nothing, selection: true })
    expect([view.state.selection.from, view.state.selection.to]).toEqual([1, 5])
  })

  test('reports nothing for an element outside the editor', () => {
    mount(paragraph(text('words')))
    const outside = document.body.appendChild(document.createElement('a'))
    outside.setAttribute('href', 'https://example.com')
    expect(contextTarget(view, outside)).toEqual(nothing)
    outside.remove()
  })
})

describe('a right-click on something other than a word', () => {
  // The paragraph is "some words here": position 5 is just after "some", 6 to 11 is "words".
  let system

  /** Mount the text with `selected` as what the system selected for the right-click, which landed at `pos`. */
  function rightClicked(selected, pos) {
    mount(paragraph(text('some words here')))
    vi.spyOn(view, 'posAtCoords').mockReturnValue({ pos, inside: 0 })
    vi.spyOn(view, 'coordsAtPos').mockReturnValue({ left: 200, right: 200, top: 0, bottom: 20 })
    let held = selected
    const dom = { toString: () => held, isCollapsed: selected === '', collapse: vi.fn(() => { held = ''; dom.isCollapsed = true }) }
    system = dom
    return dom
  }
  const target = (before = null) => contextTarget(view, view.dom.querySelector('p'), { left: 10, top: 10, before, system })
  const range = () => [view.state.selection.from, view.state.selection.to]

  test.each([[' '], ['\n'], ['']])('leaves a caret where the click was when %j was selected', (selected) => {
    const dom = rightClicked(selected, 5)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 5, 6)))
    expect(target({ from: 1, to: 1 })).toEqual(nothing)
    expect(range()).toEqual([5, 5])
    expect(dom.collapse).toHaveBeenCalled()
  })

  test('keeps a selected word', () => {
    const dom = rightClicked('words', 8)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6, 11)))
    expect(target({ from: 1, to: 1 })).toEqual({ ...nothing, selection: true })
    expect(range()).toEqual([6, 11])
    expect(dom.collapse).not.toHaveBeenCalled()
  })

  test('reports a selected word that the editor has not read yet, inside a shadow root', () => {
    // Inside a shadow root the browser's selection can claim to be collapsed while it holds text.
    const dom = rightClicked('words', 8)
    dom.isCollapsed = true
    expect(target({ from: 1, to: 1 })).toEqual({ ...nothing, selection: true })
  })

  test('keeps a selection that was clicked inside, even at a space', () => {
    const dom = rightClicked(' words ', 5)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 12)))
    dom.toString = () => ' '
    expect(target({ from: 1, to: 12 })).toEqual({ ...nothing, selection: true })
    expect(range()).toEqual([1, 12])
  })

  test.each([[10, 10], [6, 1], [14, 19]])('keeps the caret in a word when it is clicked at %i, %i', (left, top) => {
    const dom = rightClicked('words', 9)
    view.coordsAtPos.mockReturnValue({ left: 10, right: 10, top: 0, bottom: 20 })
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6, 11)))
    expect(contextTarget(view, view.dom.querySelector('p'), { left, top, before: { from: 8, to: 8 }, system: dom })).toEqual(nothing)
    expect(range()).toEqual([8, 8])
    expect(view.coordsAtPos).toHaveBeenCalledWith(8)
    expect(dom.collapse).toHaveBeenCalled()
  })

  test.each([['beside', 30, 10], ['below', 10, 40]])('keeps the caret in the word it is in when the click is %s it', (_, left, top) => {
    const dom = rightClicked('words', 9)
    view.coordsAtPos.mockReturnValue({ left: 10, right: 10, top: 0, bottom: 20 })
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6, 11)))
    contextTarget(view, view.dom.querySelector('p'), { left, top, before: { from: 8, to: 8 }, system: dom })
    expect(range()).toEqual([8, 8])
    expect(dom.collapse).toHaveBeenCalled()
  })

  test.each([[6], [11]])('keeps a caret at the start or end of the word that is clicked, at %i', (caret) => {
    const dom = rightClicked('words', 9)
    view.coordsAtPos.mockReturnValue({ left: 10, right: 10, top: 0, bottom: 20 })
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6, 11)))
    contextTarget(view, view.dom.querySelector('p'), { left: 60, top: 10, before: { from: caret, to: caret }, system: dom })
    expect(range()).toEqual([caret, caret])
  })

  test('selects the word when the caret is in another word', () => {
    const dom = rightClicked('words', 9)
    view.coordsAtPos.mockReturnValue({ left: 10, right: 10, top: 0, bottom: 20 })
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6, 11)))
    contextTarget(view, view.dom.querySelector('p'), { left: 60, top: 10, before: { from: 3, to: 3 }, system: dom })
    expect(range()).toEqual([6, 11])
    expect(dom.collapse).not.toHaveBeenCalled()
  })

  test('changes nothing when the click is outside the text', () => {
    const dom = rightClicked(' ', 5)
    view.posAtCoords.mockReturnValue(null)
    target({ from: 1, to: 1 })
    expect(dom.collapse).not.toHaveBeenCalled()
  })
})

describe('a click on the editor around the document', () => {
  /** Mount a document in the wrapper the editor puts it in, and add `html` beside it. */
  function wrapped(html) {
    mount(paragraph(text('some words')))
    const wrapper = host.appendChild(document.createElement('div'))
    wrapper.className = 'Markup-toolbar-wrapper'
    wrapper.appendChild(view.dom)
    wrapper.insertAdjacentHTML('afterbegin', html)
    return wrapper
  }

  test.each([
    ['search field', '<div class="Markup-searchbar"><input type="search"></div>', 'input'],
    ['dialog input', '<dialog class="Markup-prompt"><input type="text"></dialog>', 'input'],
    ['text area', '<dialog class="Markup-prompt"><textarea></textarea></dialog>', 'textarea'],
  ])('reports a text field for the %s', (_, html, selector) => {
    const wrapper = wrapped(html)
    expect(contextTarget(view, wrapper.querySelector(selector))).toEqual({ ...nothing, area: 'field' })
  })

  test.each([
    ['toolbar', '<div class="Markup-toolbar"><span class="hit">B</span></div>'],
    ['search bar', '<div class="Markup-searchbar"><span class="hit">1/2</span></div>'],
    ['dialog', '<dialog class="Markup-prompt"><p class="hit">Edit link</p></dialog>'],
    ['dimmed area behind a dialog', '<div class="Markup-prompt-overlay hit"></div>'],
  ])('reports the controls for the %s, and leaves the selection alone', (_, html) => {
    const wrapper = wrapped(html)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 5)))
    expect(contextTarget(view, wrapper.querySelector('.hit'))).toEqual({ ...nothing, area: 'controls' })
    expect([view.state.selection.from, view.state.selection.to]).toEqual([1, 5])
  })

  test('reports the document for the space around it', () => {
    const wrapper = wrapped('')
    expect(contextTarget(view, wrapper)).toEqual(nothing)
  })

  test('reports the document for a checkbox in it', () => {
    wrapped('')
    const box = view.dom.querySelector('p').appendChild(document.createElement('input'))
    box.type = 'checkbox'
    expect(contextTarget(view, box).area).toBe('document')
  })
})

describe('a click on a codeview', () => {
  /**
   * A code block drawn as a codeview draws it: the source, a box standing in for it, and a bar of buttons.
   * `selectRenderedBlock` is the codeview's method, which a codeview need not have.
   */
  function codeview(selectRenderedBlock) {
    host = document.body.appendChild(document.createElement('div'))
    const code = schema.nodes.code_block.create(null, text('graph TD'))
    const state = EditorState.create({ doc: schema.nodes.doc.create(null, [paragraph(text('some words')), code]) })
    view = new EditorView(host, {
      state,
      nodeViews: {
        code_block: () => {
          const dom = document.createElement('pre')
          const contentDOM = dom.appendChild(document.createElement('code'))
          dom.insertAdjacentHTML('beforeend', '<div class="drawn" contenteditable="false">' +
            '<a href="https://drawn.example">shown</a><table><tbody><tr><td>cell</td></tr></tbody></table>' +
            '<button>own</button></div>' +
            '<div class="bar" contenteditable="false"><button contenteditable="false">Source</button></div>')
          dom.codeView = { selectRenderedBlock }
          return { dom, contentDOM, ignoreMutation: () => true }
        }
      }
    })
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 5)))
    return (selector) => view.dom.querySelector(selector)
  }
  const range = () => [view.state.selection.from, view.state.selection.to]
  // The paragraph takes positions 0 to 12, so the code block's text starts at 13.
  const block = [13, 13]
  const select = vi.fn(() => {
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 13)))
    return true
  })

  test.each(['.drawn a', '.drawn td', '.drawn button', '.bar'])('reports a rendered block clicked at %s', (selector) => {
    const find = codeview(select)
    const target = contextTarget(view, find(selector))
    expect(target).toEqual({ ...nothing, area: 'rendered', selection: true })
    expect(range()).toEqual(block)
  })

  test('moves the browser selection to the caret the codeview leaves', () => {
    const find = codeview(select)
    const system = { toString: () => 'shown', collapse: vi.fn() }
    contextTarget(view, find('.drawn a'), { left: 1, top: 1, before: null, system })
    expect(system.collapse).toHaveBeenCalledWith(...Object.values(view.domAtPos(13)))
  })

  test('leaves the browser selection to the editor when the codeview selects the whole node', () => {
    const find = codeview(() => {
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 12)))
      return true
    })
    const system = { toString: () => 'shown', collapse: vi.fn() }
    expect(contextTarget(view, find('.drawn a'), { left: 1, top: 1, before: null, system }).area).toBe('rendered')
    expect(system.collapse).not.toHaveBeenCalled()
  })

  test('reports a codeview button as a control, without asking the codeview to select', () => {
    const method = vi.fn(() => true)
    const find = codeview(method)
    expect(contextTarget(view, find('.bar button'))).toEqual({ ...nothing, area: 'controls' })
    expect(method).not.toHaveBeenCalled()
    expect(range()).toEqual([1, 5])
  })

  test('reports what a codeview draws around its source as a control', () => {
    const find = codeview(() => false)
    expect(contextTarget(view, find('.bar'))).toEqual({ ...nothing, area: 'controls' })
    expect(range()).toEqual([1, 5])
  })

  test('reports nothing special for a codeview without the method, and leaves the selection alone', () => {
    const find = codeview(undefined)
    expect(contextTarget(view, find('.drawn a'))).toEqual(nothing)
    expect(range()).toEqual([1, 5])
  })

  test('reports nothing special for other content that is not editable, and leaves the selection alone', () => {
    mount(paragraph(text('some words')))
    const box = view.dom.querySelector('p').appendChild(document.createElement('span'))
    box.setAttribute('contenteditable', 'false')
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 5)))
    expect(contextTarget(view, box)).toEqual(nothing)
    expect(range()).toEqual([1, 5])
  })

  test('still reports the link around an image', () => {
    mount(paragraph(schema.nodes.image.create({ src: 'picture.png' }, null, [link])))
    const target = contextTarget(view, view.dom.querySelector('img[src="picture.png"]'))
    expect(target).toEqual({ ...nothing, link: 'https://example.com/page', image: true, selection: true })
  })
})

describe('a click in a diagram code block', () => {
  afterEach(() => { MU.diagramRenderers = undefined })

  const mathBlock = () => schema.nodes.code_block.create({ language: 'math' }, [schema.text('x^2')])

  test('reports the language when a renderer is registered for it', () => {
    MU.diagramRenderers = { math: () => '<svg/>' }
    mount(mathBlock())
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 2, 2)))
    expect(contextTarget(view, view.dom.querySelector('code') ?? view.dom.firstElementChild)).toEqual({ ...nothing, codeBlock: true, diagram: 'math' })
  })

  test('reports no diagram without a renderer', () => {
    mount(mathBlock())
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 2, 2)))
    expect(contextTarget(view, view.dom.querySelector('code') ?? view.dom.firstElementChild).diagram).toBeNull()
  })
})

describe('a click in a code block', () => {
  test('reports the code block', () => {
    mount(schema.nodes.code_block.create(null, [schema.text('let x = 1')]))
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3, 3)))
    expect(contextTarget(view, view.dom.querySelector('code') ?? view.dom.firstElementChild)).toEqual({ ...nothing, codeBlock: true })
  })

  test('reports no code block in a paragraph', () => {
    mount(paragraph(text('plain words')))
    expect(contextTarget(view, view.dom.querySelector('p')).codeBlock).toBe(false)
  })
})

describe('a click on a link', () => {
  const other = schema.marks.link.create({ href: 'https://two.example' })
  // Positions 1-4 are "aa ", 4-7 "one", 7-11 " bb ", 11-14 "two".
  const twoLinks = () => mount(paragraph(text('aa '), text('one', link), text(' bb '), text('two', other)))
  const range = () => [view.state.selection.from, view.state.selection.to]
  const select = (from, to) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)))

  test('leaves a wider selection alone, so Cut and Copy act on all of it', () => {
    twoLinks()
    select(1, 14)
    const target = contextTarget(view, view.dom.querySelector('a'))
    expect(target).toEqual({ ...nothing, link: 'https://example.com/page', selection: true })
    expect(range()).toEqual([1, 14])
  })

  test('selects just the clicked link when a link command is chosen, whatever was selected', () => {
    twoLinks()
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    select(1, 14)
    contextTarget(view, view.dom.querySelector('a'))
    expect(selectContextLink()).toBe(true)
    expect(range()).toEqual([4, 7])
  })

  test('selects the link when the caret is just after it', () => {
    twoLinks()
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    select(7, 7)
    contextTarget(view, view.dom.querySelector('a'))
    expect(selectContextLink()).toBe(true)
    expect(range()).toEqual([4, 7])
  })

  test('selects a selected word that reaches past a partial-word link', () => {
    twoLinks()
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    select(2, 5)
    contextTarget(view, view.dom.querySelector('a'))
    selectContextLink()
    expect(range()).toEqual([4, 7])
  })

  test('selects a whole link made of differently formatted runs', () => {
    const strong = schema.marks.strong.create()
    mount(paragraph(text('aa '), text('on', link), text('e', link, strong), text(' bb')))
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    select(1, 10)
    contextTarget(view, view.dom.querySelector('a'))
    selectContextLink()
    expect(range()).toEqual([4, 7])
  })

  test('has no link to select after a click on something else', () => {
    twoLinks()
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    contextTarget(view, view.dom.querySelector('a'))
    contextTarget(view, view.dom.querySelector('p'))
    select(1, 3)
    expect(selectContextLink()).toBe(false)
    expect(range()).toEqual([1, 3])
  })
})

describe('the link commands in the context menu', () => {
  const clickLink = () => {
    mount(paragraph(text('aa '), text('one', link), text(' bb')))
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 7, 7)))
    contextTarget(view, view.dom.querySelector('a'))
  }

  test('edit selects the link, then opens its dialog', () => {
    clickLink()
    const open = vi.spyOn(MU, 'openLinkDialog').mockImplementation(() => [view.state.selection.from, view.state.selection.to])
    expect(editContextLink()).toEqual([4, 7])
    expect(open).toHaveBeenCalledTimes(1)
  })

  test('remove selects the link, then removes it', () => {
    clickLink()
    const remove = vi.spyOn(MU, 'deleteLink').mockImplementation(() => [view.state.selection.from, view.state.selection.to])
    expect(removeContextLink()).toEqual([4, 7])
    expect(remove).toHaveBeenCalledTimes(1)
  })

  test('a linked image is acted on as the click selected it', () => {
    mount(paragraph(schema.nodes.image.create({ src: 'picture.png' }, null, [link])))
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    const open = vi.spyOn(MU, 'openLinkDialog').mockImplementation(() => true)
    // ProseMirror puts separator images around an image inside a link, so the first img is not the image.
    contextTarget(view, view.dom.querySelector('img[src]'))
    expect(view.state.selection instanceof NodeSelection).toBe(true)
    expect(editContextLink()).toBe(true)
    expect(open).toHaveBeenCalledTimes(1)
    expect(view.state.selection instanceof NodeSelection).toBe(true)
  })

  test('neither runs when the link is gone', () => {
    clickLink()
    view.dispatch(view.state.tr.removeMark(4, 7, schema.marks.link))
    const open = vi.spyOn(MU, 'openLinkDialog').mockImplementation(() => true)
    const remove = vi.spyOn(MU, 'deleteLink').mockImplementation(() => true)
    expect(editContextLink()).toBe(false)
    expect(removeContextLink()).toBe(false)
    expect(open).not.toHaveBeenCalled()
    expect(remove).not.toHaveBeenCalled()
  })
})

describe('goToHeading', () => {
  const heading = (id, value) => schema.nodes.heading.create({ level: 1, id }, text(value))
  // Positions: the first heading's text starts at 1, and the paragraph after "Intro" and "More" at 14.
  const document = () => {
    mount(heading('h-intro', 'Intro'), paragraph(text('body')), heading('h-more', 'More'))
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
  }

  test('moves the caret into the heading with the id and scrolls to it', () => {
    document()
    // jsdom cannot measure, so the transaction is looked at rather than applied.
    const dispatch = vi.spyOn(view, 'dispatch').mockImplementation(() => {})
    expect(goToHeading('h-more')).toBe(true)
    const tr = dispatch.mock.calls[0][0]
    expect(tr.selection.empty).toBe(true)
    expect(tr.selection.$from.parent.attrs.id).toBe('h-more')
    expect(tr.scrolledIntoView).toBe(true)
  })

  test.each([['missing'], ['']])('does nothing for %j', (id) => {
    document()
    const before = view.state.selection.from
    expect(goToHeading(id)).toBe(false)
    expect(view.state.selection.from).toBe(before)
  })

  test('ignores an element that is not a heading but has the id', () => {
    mount(schema.nodes.div.create({ id: 'h-intro' }, [paragraph(text('body'))]))
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    expect(goToHeading('h-intro')).toBe(false)
  })
})

describe('installContextTargetReporting', () => {
  test('remembers the selection from before the right button went down', () => {
    window.webkit = { messageHandlers: { contextTarget: { postMessage: () => {} } } }
    mount(paragraph(text('some words here')))
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 12)))
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    vi.spyOn(view, 'posAtCoords').mockReturnValue({ pos: 5, inside: 0 })
    vi.spyOn(view, 'coordsAtPos').mockReturnValue({ left: 200, right: 200, top: 0, bottom: 20 })
    const system = { toString: () => ' ', isCollapsed: false, collapse: () => {} }
    const remove = installContextTargetReporting(document, () => system)
    const p = view.dom.querySelector('p')

    p.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }))
    // The system replaces the selection between the two events.
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 5, 6)))
    p.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    remove()

    // The click was inside the earlier selection, so no caret is placed.
    expect([view.state.selection.from, view.state.selection.to]).toEqual([5, 6])
  })

  test('posts the target of a right-click, including from inside a shadow root', () => {
    const posted = []
    window.webkit = { messageHandlers: { contextTarget: { postMessage: message => posted.push(JSON.parse(message)) } } }
    const outer = document.body.appendChild(document.createElement('div'))
    const inner = outer.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'))
    const doc = schema.nodes.doc.create(null, [paragraph(text('linked', link))])
    view = new EditorView(inner, { state: EditorState.create({ doc }) })
    host = outer
    vi.spyOn(MU, 'activeView').mockReturnValue(view)
    const remove = installContextTargetReporting(document, () => null)

    view.dom.querySelector('a').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, composed: true }))
    remove()

    expect(posted).toEqual([{ ...nothing, link: 'https://example.com/page' }])
  })
})
