import { MU, NodeSelection, TextSelection } from 'markupeditor'
import { getSuggestions } from './suggestions.js'
import { diagramLanguage } from './copy-diagram.js'

/** The position of the node of type `name` whose DOM holds `element`, or null. */
function nodePosition(view, element, name) {
  let found = null
  view.state.doc.descendants((node, pos) => {
    if (found === null && node.type.name === name && view.nodeDOM(pos)?.contains(element)) found = pos
    return found === null
  })
  return found
}

/** The browser's selection, which inside a shadow root only some browsers offer on the root. */
function systemSelection(view) {
  return view?.root.getSelection?.() ?? window.getSelection()
}

/** Elements that hold text, such as the inputs of the search bar and the dialogs. */
const TEXT_FIELD = 'textarea, input:not([type="checkbox"], [type="radio"], [type="button"])'

/**
 * Whether `element` is one of the editor's controls around the document: the toolbar, the search bar, a dialog,
 * or what covers the document behind one. The editor puts them in a wrapper with the document, and the wrapper
 * itself is only the space around them.
 */
function isControl(view, element) {
  const wrapper = view.dom.closest('.Markup-toolbar-wrapper')
  return wrapper !== null && wrapper !== element && wrapper.contains(element) && !view.dom.contains(element)
}

/**
 * Whether `element` is part of something drawn around or in place of the document's content, such as a codeview's
 * diagram or buttons, so is not itself in the document.
 */
function isDrawnContent(view, element) {
  const box = element.closest('[contenteditable="false"]')
  return box !== null && box !== view.dom && view.dom.contains(box)
}

/** Move the browser's selection to the editor's caret. */
function collapseToCaret(view, system) {
  // The editor may not have read the browser's selection yet, in which case it leaves it in place.
  const caret = view.domAtPos(view.state.selection.head)
  system?.collapse(caret.node, caret.offset)
}

/**
 * Describe a right-click on `element`, which is drawn content. A codeview's buttons are controls. Otherwise a
 * codeview with a `selectRenderedBlock` method is asked to select its block, so the block can be cut and copied:
 * it answers false when it is showing the block's source, which makes what was clicked a control too. Drawn
 * content of anything else is nothing in particular.
 */
function drawnTarget(view, element, target, system) {
  const pos = nodePosition(view, element, 'code_block')
  if (pos === null) return target
  if (element.closest('button[contenteditable="false"]')) return { ...target, area: 'controls' }
  const codeView = view.nodeDOM(pos).codeView
  if (typeof codeView?.selectRenderedBlock !== 'function') return target
  view.focus()
  if (!codeView.selectRenderedBlock()) return { ...target, area: 'controls' }
  // A selected node is left to the editor to show; a caret in the browser would replace it.
  if (view.state.selection.empty) collapseToCaret(view, system)
  return { ...target, area: 'rendered', selection: true, diagram: diagramLanguage(view) }
}

/** The extent of the link that `anchor` shows, or null. */
function linkRange(view, anchor) {
  const pos = view.posAtDOM(anchor, 0)
  const $pos = view.state.doc.resolve(pos)
  const mark = $pos.nodeAfter?.marks.find(m => m.type.name === 'link')
  if (!mark) return null
  const runs = []
  $pos.parent.forEach((child, offset) => {
    if (!mark.isInSet(child.marks)) return
    const from = $pos.start() + offset
    const last = runs[runs.length - 1]
    if (last && last.to === from) last.to = from + child.nodeSize
    else runs.push({ from, to: from + child.nodeSize })
  })
  return runs.find(run => run.from <= pos && pos < run.to) ?? null
}

/** The extent of the link last right-clicked, which the menu's link commands act on, or null. */
let clickedLink = null

/**
 * Select the link last right-clicked, so a link command acts on the whole link whatever was selected or where the
 * caret was. Cut, Copy and the like still act on the selection the click left.
 *
 * @returns {boolean} whether there was a link to select
 */
export function selectContextLink() {
  const view = MU.activeView()
  if (!view || !clickedLink) return false
  // A clicked image or suggestion was selected by the click, which a link around it is already acted on through.
  if (clickedLink.selected) return true
  const { doc } = view.state
  const { from, to } = clickedLink
  // The document may have changed since the click.
  if (to > doc.content.size || !doc.rangeHasMark(from, to, doc.type.schema.marks.link)) return false
  view.focus()
  view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, from, to)))
  return true
}

/** Open the dialog for the link last right-clicked. A single expression, as the menu runs it. */
export function editContextLink() {
  return selectContextLink() ? MU.openLinkDialog() : false
}

/** Remove the link last right-clicked. A single expression, as the menu runs it. */
export function removeContextLink() {
  return selectContextLink() ? MU.deleteLink() : false
}

/**
 * Move the caret to the start of the heading with `id` and scroll there, which is what following a link to it does.
 *
 * @param {string} id
 * @returns {boolean} whether there was such a heading
 */
export function goToHeading(id) {
  const view = MU.activeView()
  if (!view || !id) return false
  let found = null
  view.state.doc.descendants((node, pos) => {
    if (found === null && node.type.name === 'heading' && node.attrs.id === id) found = pos
    return found === null
  })
  if (found === null) return false
  view.focus()
  const selection = TextSelection.near(view.state.doc.resolve(found + 1))
  view.dispatch(view.state.tr.setSelection(selection).scrollIntoView())
  return true
}

/** How far to either side of a caret, in pixels, a click still counts as being on it. */
const CARET_REACH = 5

/** Whether the click landed on the caret that was there before it. */
function isOnCaret(view, { left, top, before }) {
  if (!before || before.from !== before.to) return false
  const caret = view.coordsAtPos(before.from)
  return Math.abs(left - caret.left) <= CARET_REACH && top >= caret.top && top <= caret.bottom
}

const WORD_CHARACTER = /[\p{L}\p{N}_]/u

/** Whether `caret` is in or at either end of the word that `pos` is in or beside. */
function isInWordAt(view, caret, pos) {
  const $pos = view.state.doc.resolve(pos)
  const $caret = view.state.doc.resolve(caret)
  if (!$pos.parent.isTextblock || !$pos.sameParent($caret)) return false
  // Anything that is not text counts as one character, so offsets match positions.
  const text = $pos.parent.textBetween(0, $pos.parent.content.size, '\ufffc', '\ufffc')
  let from = $pos.parentOffset
  let to = from
  while (from > 0 && WORD_CHARACTER.test(text[from - 1])) from--
  while (to < text.length && WORD_CHARACTER.test(text[to])) to++
  return from < to && $caret.parentOffset >= from && $caret.parentOffset <= to
}

/** Where a right-click should leave a caret, or null to keep what the system selected for it. */
function caretPosition(view, click) {
  if (isOnCaret(view, click)) return click.before.from
  if (click.system.toString().trim() !== '') {
    // A word the caret is in is not selected, so what is pasted at the caret can be pasted again. Any other
    // selected word is kept, since the system's look up and spelling commands act on it.
    const clicked = view.posAtCoords({ left: click.left, top: click.top })?.pos
    const { before } = click
    const caretInWord = before?.from === before?.to && clicked !== undefined && isInWordAt(view, before.from, clicked)
    return caretInWord ? before.from : null
  }
  const pos = view.posAtCoords({ left: click.left, top: click.top })?.pos
  const { before } = click
  const insideSelection = before && before.from < before.to && pos >= before.from && pos <= before.to
  return pos === undefined || insideSelection ? null : pos
}

/**
 * Put a caret back where a right-click was on it, or where one landed that the system selected only space or a
 * line break for, so that something can be inserted there.
 */
function placeCaret(view, click) {
  if (!click.system) return
  const pos = caretPosition(view, click)
  if (pos === null) return
  view.focus()
  view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos))))
  collapseToCaret(view, click.system)
}

/**
 * Describe what `element` is part of, for the context menu. A right-clicked image or suggestion is also
 * selected, so the menu's commands act on it, as is a block a codeview draws in place of its source. A
 * right-clicked link is remembered for `selectContextLink`, which selects it when a link command is chosen.
 * Text fields and controls are reported only by their area, and the selection is left alone.
 *
 * The area is `field` for a text field, `controls` for the editor's and codeviews' controls, `rendered` for what
 * a codeview draws in place of its source, and otherwise `document`.
 *
 * @param {object} view - EditorView
 * @param {Element} element - the element that was right-clicked
 * @param {{left: number, top: number, before: {from: number, to: number}|null, system: Selection}} [click] - where
 *   the click was, the editor's selection before it, and the browser's selection after it
 * @returns {{area: string, link: string|null, image: boolean, table: boolean, suggestion: boolean,
 *   selection: boolean, codeBlock: boolean, diagram: string|null}}
 */
export function contextTarget(view, element, click) {
  const target = { area: 'document', link: null, image: false, table: false, suggestion: false, selection: false, codeBlock: false, diagram: null }
  clickedLink = null
  if (!view || !element) return target
  if (!view.dom.contains(element)) {
    if (element.matches(TEXT_FIELD)) target.area = 'field'
    else if (isControl(view, element)) target.area = 'controls'
    return target
  }
  const id = element.closest('[data-suggestion-id]')?.getAttribute('data-suggestion-id')
  const suggestion = id ? getSuggestions(view.state).pending.find(s => s.id === id) : undefined
  const imageAt = suggestion ? null : nodePosition(view, element, 'image')
  if (!suggestion && imageAt === null && isDrawnContent(view, element)) {
    return drawnTarget(view, element, target, click?.system)
  }

  // Read before selecting: dispatching can redraw `element` out of the document.
  const anchor = element.closest('a[href]')
  target.link = anchor?.getAttribute('href') ?? null
  target.table = element.closest('td, th') !== null
  if (suggestion) {
    target.suggestion = true
    if (anchor) clickedLink = { selected: true }
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, suggestion.from, suggestion.to)))
  } else if (imageAt !== null) {
    target.image = true
    if (anchor) clickedLink = { selected: true }
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, imageAt)))
  } else {
    // Read before placing the caret, which can redraw the anchor out of the document.
    clickedLink = anchor?.isConnected ? linkRange(view, anchor) : null
    if (click) placeCaret(view, click)
  }
  // The browser's selection can be ahead of the editor's right after a right-click.
  // Its text is checked because inside a shadow root it can claim to be collapsed when it is not.
  target.selection = !view.state.selection.empty || (click?.system?.toString() ?? '') !== ''
  target.codeBlock = view.state.selection.$from.parent.type.name === 'code_block'
  target.diagram = diagramLanguage(view)
  return target
}

/**
 * Tell the app what was right-clicked, before it shows the context menu.
 *
 * @param {Document} root
 * @param {(view: object) => Selection} [selectionOf] - reads the browser's selection
 * @returns {() => void} removes the listeners
 */
export function installContextTargetReporting(root, selectionOf = systemSelection) {
  // The system changes the selection for a right-click after the button goes down.
  let before = null
  const remember = (event) => {
    if (event.button !== 2 && !event.ctrlKey) return
    const selection = MU.activeView()?.state.selection
    before = selection ? { from: selection.from, to: selection.to } : null
  }
  const report = (event) => {
    const handler = window.webkit?.messageHandlers?.contextTarget
    if (!handler) return
    const origin = event.composedPath()[0]
    const element = origin?.nodeType === 1 ? origin : origin?.parentElement
    const view = MU.activeView()
    const click = { left: event.clientX, top: event.clientY, before, system: selectionOf(view) }
    handler.postMessage(JSON.stringify(contextTarget(view, element, click)))
    before = null
  }
  root.addEventListener('mousedown', remember, true)
  root.addEventListener('contextmenu', report, true)
  return () => {
    root.removeEventListener('mousedown', remember, true)
    root.removeEventListener('contextmenu', report, true)
  }
}
