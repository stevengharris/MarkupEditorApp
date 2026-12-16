import { describe, test, expect, vi } from 'vitest'
import { MU } from 'markupeditor'
import { describeSelection, installErrorDetail } from '../src/error-detail.js'

function fakeView() {
  const $pos = (pos, depth, name) => ({ pos, depth, parent: { type: { name } } })
  return {
    state: {
      selection: { constructor: { name: 'TextSelection' }, empty: true, $anchor: $pos(1, 1, 'paragraph'), $head: $pos(1, 1, 'paragraph') },
      doc: { content: { size: 12 } },
    },
  }
}

describe('describeSelection', () => {
  test('reports the type and where each end sits', () => {
    expect(describeSelection(fakeView())).toEqual({
      type: 'TextSelection',
      empty: true,
      anchor: { pos: 1, depth: 1, parent: 'paragraph' },
      head: { pos: 1, depth: 1, parent: 'paragraph' },
      docSize: 12,
    })
  })

  test('is null without a view', () => {
    expect(describeSelection(null)).toBeNull()
  })
})

describe('installErrorDetail', () => {
  test('reports the stack and the selection of an uncaught error', () => {
    let listener
    installErrorDetail({ addEventListener: (_, fn) => { listener = fn } })
    vi.spyOn(MU, 'activeView').mockReturnValue(fakeView())
    const report = vi.spyOn(MU, 'reportError').mockImplementation(() => {})
    const error = new TypeError("null is not an object (evaluating 'range.$from')")
    listener({ message: error.message, error, filename: 'markup-editor.js', lineno: 10, colno: 5 })
    const [code, message] = report.mock.calls[0]
    expect(code).toBe('InternalDetail')
    expect(message.startsWith(`${error.message} {`)).toBe(true)
    const detail = JSON.parse(message.slice(error.message.length + 1))
    expect(detail.at).toBe('markup-editor.js:10:5')
    expect(detail.stack).toContain('TypeError')
    expect(detail.selection.anchor.parent).toBe('paragraph')
  })

  test('still reports when the selection cannot be read', () => {
    let listener
    installErrorDetail({ addEventListener: (_, fn) => { listener = fn } })
    vi.spyOn(MU, 'activeView').mockImplementation(() => { throw new Error('no view') })
    const report = vi.spyOn(MU, 'reportError').mockImplementation(() => {})
    listener({ message: 'boom', filename: 'f', lineno: 1, colno: 1 })
    expect(report.mock.calls[0][1]).toContain('Detail could not be gathered: no view')
  })
})
