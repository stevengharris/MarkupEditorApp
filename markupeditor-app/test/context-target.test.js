import { describe, test, expect, afterEach, vi } from 'vitest'
import { MU, EditorState, EditorView, NodeSelection, TextSelection } from 'markupeditor'
import { contextTarget, installContextTargetReporting } from '../src/context-target.js'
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

const nothing = { link: null, image: false, table: false, suggestion: false, selection: false }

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

  test.each([['beside', 30, 10], ['below', 10, 40]])('selects the word when the click is %s the caret', (_, left, top) => {
    const dom = rightClicked('words', 9)
    view.coordsAtPos.mockReturnValue({ left: 10, right: 10, top: 0, bottom: 20 })
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6, 11)))
    contextTarget(view, view.dom.querySelector('p'), { left, top, before: { from: 8, to: 8 }, system: dom })
    expect(range()).toEqual([6, 11])
  })

  test('changes nothing when the click is outside the text', () => {
    const dom = rightClicked(' ', 5)
    view.posAtCoords.mockReturnValue(null)
    target({ from: 1, to: 1 })
    expect(dom.collapse).not.toHaveBeenCalled()
  })
})

describe('a click on content a preview draws', () => {
  /** Add a non-editable box of preview markup inside the editor, as a node view does. */
  function preview(html) {
    mount(paragraph(text('some words'), text(' here', link)))
    const box = document.createElement('div')
    box.setAttribute('contenteditable', 'false')
    box.innerHTML = html
    view.dom.querySelector('p').appendChild(box)
    return box
  }

  test.each([
    ['link', '<a href="https://preview.example">shown</a>', 'a'],
    ['table cell', '<table><tbody><tr><td>shown</td></tr></tbody></table>', 'td'],
  ])('reports no %s and leaves the selection alone', (_, html, selector) => {
    const box = preview(html)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 5)))
    const system = { toString: () => ' ', isCollapsed: false, collapse: vi.fn() }
    vi.spyOn(view, 'posAtCoords').mockReturnValue({ pos: 8, inside: 0 })

    const target = contextTarget(view, box.querySelector(selector), { left: 1, top: 1, before: null, system })

    expect(target).toEqual(nothing)
    expect([view.state.selection.from, view.state.selection.to]).toEqual([1, 5])
    expect(system.collapse).not.toHaveBeenCalled()
  })

  test('still reports the link around an image', () => {
    mount(paragraph(schema.nodes.image.create({ src: 'picture.png' }, null, [link])))
    const target = contextTarget(view, view.dom.querySelector('img[src="picture.png"]'))
    expect(target).toEqual({ ...nothing, link: 'https://example.com/page', image: true, selection: true })
  })
})

describe('a click on a link while more than the link is selected', () => {
  const other = schema.marks.link.create({ href: 'https://two.example' })
  // Positions 1-4 are "aa ", 4-7 "one", 7-11 " bb ", 11-14 "two".
  const twoLinks = () => mount(paragraph(text('aa '), text('one', link), text(' bb '), text('two', other)))
  const range = () => [view.state.selection.from, view.state.selection.to]

  test('selects just the link that was clicked', () => {
    twoLinks()
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 14)))
    const target = contextTarget(view, view.dom.querySelector('a'))
    expect(target).toEqual({ ...nothing, link: 'https://example.com/page', selection: true })
    expect(range()).toEqual([4, 7])
  })

  test('keeps a selection within the link', () => {
    twoLinks()
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 5, 6)))
    contextTarget(view, view.dom.querySelector('a'))
    expect(range()).toEqual([5, 6])
  })

  test('selects a whole link made of differently formatted runs', () => {
    const strong = schema.marks.strong.create()
    mount(paragraph(text('aa '), text('on', link), text('e', link, strong), text(' bb')))
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 10)))
    contextTarget(view, view.dom.querySelector('a'))
    expect(range()).toEqual([4, 7])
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
