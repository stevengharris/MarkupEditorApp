import { describe, test, expect, afterEach, vi } from 'vitest'
import { MU, EditorState, EditorView, TextSelection, transformPastedText } from 'markupeditor'
import { pasteLiteralText } from '../src/paste-literal.js'

const { schema } = MU
const paragraph = (value) => schema.nodes.paragraph.create(null, value ? [schema.text(value)] : [])
const codeBlock = (value) => schema.nodes.code_block.create(null, [schema.text(value)])

let view, host

function mount(block, at) {
  host = document.body.appendChild(document.createElement('div'))
  const doc = schema.nodes.doc.create(null, [block])
  const state = EditorState.create({ doc, selection: TextSelection.create(doc, at) })
  view = new EditorView(host, { state, transformPastedText })
  vi.spyOn(MU, 'activeView').mockReturnValue(view)
}

const blocks = () => view.state.doc.content.content.map(node => [node.type.name, node.textContent])

if (typeof globalThis.ClipboardEvent === 'undefined') globalThis.ClipboardEvent = class extends Event {}

afterEach(() => {
  view?.destroy()
  host?.remove()
  vi.restoreAllMocks()
})

describe('pasteLiteralText', () => {
  test.each(['List<String> names', '<p>not markup</p>', 'a &lt; b'])('inserts %j as written', (value) => {
    mount(paragraph('ab'), 2)
    expect(pasteLiteralText(value)).toBe(true)
    expect(blocks()).toEqual([['paragraph', `a${value}b`]])
  })

  test('keeps lines inside a code block', () => {
    mount(codeBlock('ab'), 2)
    pasteLiteralText('if (a<b) {\r\n  go()\r\n}')
    expect(blocks()).toEqual([['code_block', 'aif (a<b) {\n  go()\n}b']])
  })

  test('makes a paragraph of each line outside a code block', () => {
    mount(paragraph('ab'), 2)
    pasteLiteralText('one <1>\ntwo')
    expect(blocks()).toEqual([['paragraph', 'aone <1>'], ['paragraph', 'twob']])
  })

  test('answers false without an editor', () => {
    vi.spyOn(MU, 'activeView').mockReturnValue(undefined)
    expect(pasteLiteralText('text')).toBe(false)
  })
})
