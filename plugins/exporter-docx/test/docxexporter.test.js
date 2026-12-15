// @vitest-environment jsdom
//
// Imports the real BUILT dist/exporter-docx.js, not src/ -- proving the actual bundled
// artifact the app loads (the "markupeditor" specifier rewritten to a relative
// "./markup-editor.js") behaves correctly, not just its pre-bundled sources. The shared
// vitest config (plugin-kit's pluginVitestConfig, dist: true) rebuilds dist/ before this file
// (or any test file) runs, so it's always current, and redirects the relative
// "./markup-editor.js" import dist carries to the stub imported below -- there's no real
// markup-editor.js file in this repo at that path (the app copies one in at runtime).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import JSZip from 'jszip'
import { MU } from 'markupeditor-plugin-kit/testing/stub'

const getHTML = vi.fn(() => '<p>hello</p>')
const registerPlugin = vi.fn()
const activeView = vi.fn(() => null)
MU.getHTML = getHTML
MU.registerPlugin = registerPlugin
MU.activeView = activeView

const { docXExporter, DocXExporter } = await import('../dist/exporter-docx.js')
// registerPlugin fires once, at module load, above -- capture it now, before any beforeEach
// clears the mock's call history for the per-test assertions below.
const registerPluginCallArgs = registerPlugin.mock.calls[0]

function fakeMetadataDoc(text) {
    return { state: { doc: { firstChild: { type: { name: 'code_block' }, attrs: { language: 'metadata' }, textContent: text } } } }
}

beforeEach(() => {
    MU.diagramRenderers = undefined
    MU.diagramKinds = undefined
    getHTML.mockClear()
    getHTML.mockReturnValue('<p>hello</p>')
    activeView.mockReset()
    activeView.mockReturnValue(null)
})

describe('plugin registration', () => {
    it('registers a DocX exporter plugin whose run callback is bound to the exporter instance', () => {
        const [plugin, ...rest] = registerPluginCallArgs
        expect(plugin.name).toBe('DocX')
        expect(plugin.type).toBe('exporter')
        expect(plugin.ext).toBe('docx')
        expect(typeof plugin.run).toBe('function')
        expect(rest).toEqual([])
    })
})

describe('DocXExporter.run(), the full real pipeline (resolveImages -> converter -> Packer)', () => {
    it('returns {result, warnings, metadata} with a real, decodable docx as base64', async () => {
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(getHTML).toHaveBeenCalled()
        expect(envelope.warnings).toEqual([])
        expect(envelope.metadata).toBeNull()
        expect(envelope.result).toBeTruthy()

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const documentXml = await zip.file('word/document.xml').async('string')
        expect(documentXml).toContain('hello')
    })

    it('an empty document produces a valid, decodable minimal docx, no crash', async () => {
        getHTML.mockReturnValue('')
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])
        expect(envelope.result).toBeTruthy()

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        expect(await zip.file('word/document.xml').async('string')).toContain('<w:body>')
        expect(await zip.file('word/styles.xml').async('string')).toBeTruthy()
    })

    it('configures a real Letter page size/margins, and a FIXED-layout table\'s grid columns fit within the configured content width (docx\'s library default is A4)', async () => {
        getHTML.mockReturnValue('<table><tr><td><p>a</p></td><td><p>b</p></td></tr></table>')
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const documentXml = await zip.file('word/document.xml').async('string')

        const pgSz = documentXml.match(/<w:pgSz w:w="(\d+)" w:h="(\d+)"/)
        expect(Number(pgSz[1])).toBe(12240) // Letter width, not docx's A4 default
        expect(Number(pgSz[2])).toBe(15840)
        const pgMar = documentXml.match(/<w:pgMar w:top="(\d+)" w:right="(\d+)" w:bottom="(\d+)" w:left="(\d+)"/)
        const [, top, right, bottom, left] = pgMar.map(Number)
        expect([top, right, bottom, left]).toEqual([1440, 1440, 1440, 1440])

        const contentWidth = Number(pgSz[1]) - left - right
        const gridCols = [...documentXml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((m) => Number(m[1]))
        const tableWidth = gridCols.reduce((sum, w) => sum + w, 0)
        expect(tableWidth).toBeLessThanOrEqual(contentWidth)
    })

    it('converter warnings (e.g. an unhandled tag) flow through to the final envelope', async () => {
        getHTML.mockReturnValue('<p>ok</p><foo>unrecognized</foo>')
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.result).toBeTruthy() // a partial warning doesn't abort the whole export
        expect(envelope.warnings).toEqual(['unhandled tag <foo>'])
    })

    it('a data: URI image flows through resolveImages untouched and embeds as a real image -- full pipeline, no mocking needed', async () => {
        const onePixelPng =
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        getHTML.mockReturnValue(`<p><img src="data:image/png;base64,${onePixelPng}" width="10" height="10"></p>`)

        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const documentXml = await zip.file('word/document.xml').async('string')
        expect(documentXml).toContain('<w:drawing>')
    })

    it('strips a leading metadata code_block (MarkupDocument.seedMetadataBlock\'s shape) out of the exported body -- it\'s data about the document, not part of it', async () => {
        getHTML.mockReturnValue('<pre><code class="language-metadata">creator: Steven G. Harris</code></pre><p>hello</p>')
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const documentXml = await zip.file('word/document.xml').async('string')
        expect(documentXml).not.toContain('Steven G. Harris')
        expect(documentXml).toContain('hello')
    })

    it('sets docx core-properties (title, creator, description, keywords) from document metadata', async () => {
        getHTML.mockReturnValue('<p>hello</p>')
        activeView.mockReturnValue(fakeMetadataDoc(
            'creator: Steven G. Harris\ntitle: My Document\ndescription: A test document\nkeywords: [foo, bar, baz]'
        ))

        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const coreXml = await zip.file('docProps/core.xml').async('string')
        expect(coreXml).toContain('<dc:title>My Document</dc:title>')
        expect(coreXml).toContain('<dc:creator>Steven G. Harris</dc:creator>')
        expect(coreXml).toContain('<dc:description>A test document</dc:description>')
        expect(coreXml).toContain('foo, bar, baz')
    })

    it('reads block-sequence keywords with quoted items into the keywords core-property', async () => {
        activeView.mockReturnValue(fakeMetadataDoc('keywords:\n  - foo\n  - "#bar"\n  - baz'))
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])
        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        expect(await zip.file('docProps/core.xml').async('string')).toContain('foo, #bar, baz')
    })

    it('does not fail the export when a scalar field is written as a sequence', async () => {
        activeView.mockReturnValue(fakeMetadataDoc('title: [One, Two]'))
        const envelope = JSON.parse(await docXExporter.run())
        expect(envelope.warnings).toEqual([])
        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        expect(await zip.file('docProps/core.xml').async('string')).toContain('<dc:title>One, Two</dc:title>')
    })

    it('leaves docx\'s core-properties defaults alone for a document with no metadata block', async () => {
        activeView.mockReturnValue(null)
        const json = await docXExporter.run()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const coreXml = await zip.file('docProps/core.xml').async('string')
        // docx's library default ("Un-named"), not anything this exporter sets -- no
        // metadata block means no title/description/keywords were passed at all.
        expect(coreXml).not.toContain('<dc:title>')
        expect(coreXml).not.toContain('<dc:description>')
        expect(coreXml).toContain('<dc:creator>Un-named</dc:creator>')
    })

    it('returns a null result with a warning, without throwing, when something upstream fails', async () => {
        getHTML.mockImplementation(() => { throw new Error('boom') })
        const json = await docXExporter.run()
        expect(JSON.parse(json)).toEqual({
            result: null,
            warnings: ['DOCX conversion failed: boom'],
            metadata: null
        })
    })

    it('the registered run callback works correctly when called detached from the instance (what MU.runPlugin actually does)', async () => {
        const { run: registeredRun } = registerPluginCallArgs[0]
        const json = await registeredRun()
        const envelope = JSON.parse(json)
        expect(envelope.warnings).toEqual([])
        expect(envelope.result).toBeTruthy()
    })
})

describe('DocXExporter.run(), Mermaid diagrams', () => {
    const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 800 400"><text>hi</text></svg>'
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const BLOCK = '<pre><code class="language-mermaid">graph TD\n  A--&gt;B</code></pre>'

    it('embeds the diagram as an image, rasterized from the rendered SVG, scaled to the page width', async () => {
        const render = vi.fn(async () => SVG)
        const rasterize = vi.fn(async () => PNG)
        MU.diagramRenderers = { mermaid: render }
        MU.diagramKinds = { mermaid: { plugin: 'Mermaid', noun: 'diagram' } }
        getHTML.mockReturnValue(`<p>before</p>${BLOCK}`)

        const envelope = JSON.parse(await new DocXExporter({ rasterize }).run())
        expect(envelope.warnings).toEqual([])
        expect(render).toHaveBeenCalledWith('graph TD\n  A-->B', { plainLabels: false })
        expect(rasterize).toHaveBeenCalledWith(SVG, 800, 400)

        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        const documentXml = await zip.file('word/document.xml').async('string')
        expect(documentXml).toContain('<w:drawing>')
        expect(documentXml).not.toContain('graph TD')
        // 624 px (6.5 in) of content width at 9525 EMU per px
        expect(documentXml).toContain(`<wp:extent cx="${624 * 9525}" cy="${312 * 9525}"/>`)
    })

    it('leaves the code block, without a warning, when no renderer is registered', async () => {
        getHTML.mockReturnValue(BLOCK)
        const envelope = JSON.parse(await docXExporter.run())
        expect(envelope.result).toBeTruthy()
        expect(envelope.warnings).toEqual([])
        const zip = await JSZip.loadAsync(Buffer.from(envelope.result, 'base64'))
        expect(await zip.file('word/document.xml').async('string')).toContain('graph TD')
    })
})
