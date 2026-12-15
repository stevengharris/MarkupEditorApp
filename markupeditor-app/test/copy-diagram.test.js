import { describe, test, expect, afterEach, vi } from 'vitest'
import { MU, EditorState, EditorView, NodeSelection, TextSelection } from 'markupeditor'
import { diagramLanguage, copyableDiagram } from '../src/copy-diagram.js'

const { schema } = MU
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 200 100"><text>hi</text></svg>'
const PNG_DATA = 'iVBORw0KGgo='

let view, host

function mount(language, source = 'x^2') {
  host = document.body.appendChild(document.createElement('div'))
  const code = schema.nodes.code_block.create({ language }, source ? schema.text(source) : null)
  const paragraph = schema.nodes.paragraph.create(null, schema.text('words'))
  view = new EditorView(host, { state: EditorState.create({ doc: schema.nodes.doc.create(null, [paragraph, code]) }) })
  return view
}

afterEach(() => {
  view?.destroy()
  host?.remove()
  view = host = undefined
  MU.diagramRenderers = undefined
  vi.restoreAllMocks()
})

describe('diagramLanguage', () => {
  test('is the language of the code block holding the caret when a renderer is registered for it', () => {
    mount('math')
    MU.diagramRenderers = { math: vi.fn() }
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 9)))
    expect(diagramLanguage(view)).toBe('math')
  })

  test('is the language of a selected code block', () => {
    mount('math')
    MU.diagramRenderers = { math: vi.fn() }
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 7)))
    expect(diagramLanguage(view)).toBe('math')
  })

  test('is null without a renderer for the language', () => {
    mount('python')
    MU.diagramRenderers = { math: vi.fn() }
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 9)))
    expect(diagramLanguage(view)).toBeNull()
  })

  test('is null outside a code block', () => {
    mount('math')
    MU.diagramRenderers = { math: vi.fn() }
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 2)))
    expect(diagramLanguage(view)).toBeNull()
  })

  test('is null when nothing is registered', () => {
    mount('math')
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 9)))
    expect(diagramLanguage(view)).toBeNull()
  })
})

describe('copyableDiagram', () => {
  function select() {
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 7)))
  }

  test('renders the selected block and rasterizes the SVG at its own size, returning the base64 bytes', async () => {
    mount('math')
    const render = vi.fn(async () => SVG)
    const rasterize = vi.fn(async () => `data:image/png;base64,${PNG_DATA}`)
    MU.diagramRenderers = { math: render }
    select()
    expect(await copyableDiagram({ view, rasterize })).toEqual({ png: PNG_DATA })
    expect(render).toHaveBeenCalledWith('x^2', { plainLabels: false })
    expect(rasterize).toHaveBeenCalledWith(SVG, 200, 100)
  })

  test('throws when the selection is not a diagram block', async () => {
    mount('python')
    MU.diagramRenderers = { math: vi.fn() }
    select()
    await expect(copyableDiagram({ view })).rejects.toThrow(/diagram/)
  })

  test('passes on the renderer error', async () => {
    mount('math')
    MU.diagramRenderers = { math: vi.fn(async () => { throw new Error('Undefined control sequence') }) }
    select()
    await expect(copyableDiagram({ view })).rejects.toThrow('Undefined control sequence')
  })
})
