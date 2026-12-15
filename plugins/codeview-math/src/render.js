import { mathjax } from '@mathjax/src/js/mathjax.js'
import { TeX } from '@mathjax/src/js/input/tex.js'
import { SVG } from '@mathjax/src/js/output/svg.js'
import { browserAdaptor } from '@mathjax/src/js/adaptors/browserAdaptor.js'
import { RegisterHTMLHandler } from '@mathjax/src/js/handlers/html.js'
import '@mathjax/src/js/input/tex/base/BaseConfiguration.js'
import '@mathjax/src/js/input/tex/ams/AmsConfiguration.js'
import '@mathjax/src/js/input/tex/amscd/AmsCdConfiguration.js'
import '@mathjax/src/js/input/tex/bbox/BboxConfiguration.js'
import '@mathjax/src/js/input/tex/boldsymbol/BoldsymbolConfiguration.js'
import '@mathjax/src/js/input/tex/braket/BraketConfiguration.js'
import '@mathjax/src/js/input/tex/cancel/CancelConfiguration.js'
import '@mathjax/src/js/input/tex/cases/CasesConfiguration.js'
import '@mathjax/src/js/input/tex/centernot/CenternotConfiguration.js'
import '@mathjax/src/js/input/tex/color/ColorConfiguration.js'
import '@mathjax/src/js/input/tex/enclose/EncloseConfiguration.js'
import '@mathjax/src/js/input/tex/extpfeil/ExtpfeilConfiguration.js'
import '@mathjax/src/js/input/tex/gensymb/GensymbConfiguration.js'
import '@mathjax/src/js/input/tex/mathtools/MathtoolsConfiguration.js'
import '@mathjax/src/js/input/tex/newcommand/NewcommandConfiguration.js'
import '@mathjax/src/js/input/tex/textcomp/TextcompConfiguration.js'
import '@mathjax/src/js/input/tex/textmacros/TextMacrosConfiguration.js'
import '@mathjax/src/js/input/tex/upgreek/UpgreekConfiguration.js'
import '@mathjax/src/js/input/tex/verb/VerbConfiguration.js'
import './font-ranges.js'

// Left out: `html` (links and styles from document text), `require` and `autoload` (they load
// code), `noundefined` and `noerrors` (they hide the errors reported to the user).
const PACKAGES = [
    'base', 'ams', 'amscd', 'bbox', 'boldsymbol', 'braket', 'cancel', 'cases', 'centernot',
    'color', 'enclose', 'extpfeil', 'gensymb', 'mathtools', 'newcommand', 'textcomp',
    'textmacros', 'upgreek', 'verb'
]

// Pixels per ex and em, used to size a render that has no surrounding text.
const EX = 8
const EM = 16

// The parts of MathJax's stylesheet that shapes depend on. Carried inside each SVG so an
// exported copy draws the same; without them table rules and frames fill solid.
const SVG_STYLE = [
    '.mjx-math{overflow:visible}',
    '.mjx-math path[data-c]{stroke-width:3}',
    '.mjx-math line[data-line],.mjx-math rect[data-frame]{stroke-width:70px;fill:none}',
    '.mjx-math .mjx-dashed{stroke-dasharray:140}',
    '.mjx-math .mjx-dotted{stroke-linecap:round;stroke-dasharray:0,140}',
    '.mjx-math g[data-mml-node="mtable"]>g>svg{overflow:visible}'
].join('')

RegisterHTMLHandler(browserAdaptor())

// The font ranges are already imported, so "loading" one only has to set it up.
mathjax.asyncLoad = () => {}
mathjax.asyncIsSynchronous = true

// One output for every render: a font range sets itself up in a single font instance only.
const output = new SVG({ fontCache: 'none' })

// Typesets `source` as a display equation and returns the <svg> element. Throws on a TeX error.
// Each call has its own input, so macros and labels stay within one code block.
function typeset(source) {
    const input = new TeX({ packages: PACKAGES, formatError: (_jax, error) => { throw error } })
    const mathDocument = mathjax.document('', { InputJax: input, OutputJax: output })
    output.font.loadDynamicFilesSync()
    const svg = mathDocument.convert(source, { display: true, em: EM, ex: EX, containerWidth: 1280 }).querySelector('svg')

    for (const element of svg.querySelectorAll('[data-latex]')) element.removeAttribute('data-latex')
    svg.removeAttribute('xmlns') // the serializer adds it
    svg.classList.add('mjx-math')
    svg.setAttribute('aria-label', source)
    const style = document.createElementNS(svg.namespaceURI, 'style')
    style.textContent = SVG_STYLE
    svg.prepend(style)
    return svg
}

// XML serialization, since an exporter reads the string as an SVG file.
const serialize = (svg) => new XMLSerializer().serializeToString(svg)

export function renderMath(source) {
    return serialize(typeset(source))
}

// MathJax sizes its SVG in ex units, with a viewBox in font units, or none for a tagged
// equation. Exporters take the size from the viewBox, so wrap it in one measured in pixels.
export function renderMathForExport(source) {
    const svg = typeset(source)
    const pixels = (length) => Math.ceil(parseFloat(length) * EX * 100) / 100
    const tagged = svg.getAttribute('width') === '100%'
    const width = pixels(tagged ? svg.style.minWidth : svg.getAttribute('width'))
    const height = pixels(svg.getAttribute('height'))
    svg.removeAttribute('style')
    svg.setAttribute('width', width)
    svg.setAttribute('height', height)

    const outer = document.createElementNS(svg.namespaceURI, 'svg')
    outer.setAttribute('viewBox', `0 0 ${width} ${height}`)
    outer.setAttribute('width', width)
    outer.setAttribute('height', height)
    outer.append(svg)
    return serialize(outer)
}
