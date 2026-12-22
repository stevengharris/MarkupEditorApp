import { describe, test, expect } from 'vitest'
import { MU, EditorState, EditorView } from 'markupeditor'
import { makeParser } from '../src/parser.js'
import { makeWarnings } from '../src/warnings.js'
import { makeSerializer } from '../src/serializer.js'
import { codeCorrectionPlugin, codeCorrectionKey, ensureInstalled } from '../src/code-correction.js'

const { schema } = MU

const parse = md => makeParser(schema, makeWarnings()).parse(md)
const serialize = doc => makeSerializer(makeWarnings()).serialize(doc, { escapeExtraCharacters: /</g })

const MARKDOWN = 'A paragraph.\n\n```swift\nlet i = 1\n```\n\nAnother paragraph.\n\n```\nplain\n```'

function viewFor(md, plugins = [codeCorrectionPlugin()]) {
  const state = EditorState.create({ doc: parse(md), plugins })
  return new EditorView(document.createElement('div'), { state })
}

describe('code blocks', () => {
  test('turn off spelling, autocorrect and autocapitalize', () => {
    const view = viewFor(MARKDOWN)
    const pres = [...view.dom.querySelectorAll('pre')]
    expect(pres).toHaveLength(2)
    for (const pre of pres) {
      expect(pre.getAttribute('spellcheck')).toBe('false')
      expect(pre.getAttribute('autocorrect')).toBe('off')
      expect(pre.getAttribute('autocapitalize')).toBe('off')
    }
  })

  test('are the only nodes marked', () => {
    const view = viewFor(MARKDOWN)
    for (const p of view.dom.querySelectorAll('p')) {
      expect(p.hasAttribute('spellcheck')).toBe(false)
      expect(p.hasAttribute('autocorrect')).toBe(false)
      expect(p.hasAttribute('autocapitalize')).toBe(false)
    }
  })

  test('are marked after one is added to the document', () => {
    const view = viewFor('Just a paragraph.')
    expect(view.dom.querySelector('pre')).toBeNull()
    const codeBlock = schema.nodes.code_block.create(null, schema.text('x'))
    view.dispatch(view.state.tr.insert(view.state.doc.content.size, codeBlock))
    expect(view.dom.querySelector('pre').getAttribute('autocorrect')).toBe('off')
  })
})

describe('the document', () => {
  test('is unchanged, so the attributes are not saved', () => {
    const plain = viewFor(MARKDOWN, [])
    const marked = viewFor(MARKDOWN)
    expect(serialize(marked.state.doc)).toBe(serialize(plain.state.doc))
  })
})

describe('ensureInstalled', () => {
  test('adds the plugin once, however often it is called', () => {
    const view = viewFor(MARKDOWN, [])
    expect(codeCorrectionKey.get(view.state)).toBeUndefined()
    ensureInstalled(view)
    ensureInstalled(view)
    expect(view.state.plugins.filter(p => p.spec.key === codeCorrectionKey)).toHaveLength(1)
    expect(view.dom.querySelector('pre').getAttribute('autocorrect')).toBe('off')
  })

  test('keeps the plugins that were already there', () => {
    const view = viewFor(MARKDOWN, [codeCorrectionPlugin()])
    const before = view.state.plugins.length
    ensureInstalled(view)
    expect(view.state.plugins).toHaveLength(before)
    const other = viewFor(MARKDOWN, [])
    ensureInstalled(other)
    expect(other.state.plugins).toHaveLength(1)
  })
})
