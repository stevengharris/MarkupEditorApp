import { MU, Plugin, Selection, TextSelection, NodeSelection, __parseFromClipboard } from "markupeditor"
import mathStyle from "../styles/math.css" with { type: "css" }
import { MathView, isMathLanguage } from "./mathview.js"
import { renderMathForExport } from "./render.js"
import pkg from "../package.json" with { type: "json" }
import { registerCodeView } from "markupeditor-plugin-kit/register"
import { registerDiagramRenderer } from "markupeditor-plugin-kit/diagrams"

export { isMathLanguage }

const HIDE_CARET_CLASS = 'math-hide-caret'

export class MathPlugin {

    // Add the math css to the root node
    adoptMathStyles(view) {
        const root = view.dom.getRootNode()
        if (!root.adoptedStyleSheets?.includes(mathStyle)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, mathStyle]
        }
    }

    // Return the MathView at the pos in the view
    mathViewAt(view, pos) {
        const instance = view.nodeDOM(pos)?.codeView
        return instance instanceof MathView ? instance : null
    }

    // If we are looking at a math equation as opposed to source, return the MathView
    equationBlockAt(view, pos) {
        const instance = this.mathViewAt(view, pos)
        return instance?.mode === 'equation' ? instance : null
    }

    // Plain ArrowLeft/ArrowRight treats an Equation-mode code_block as a single
    // atomic hop, like an image: arrowing in lands on the canonical position.
    // Unlike an image, which uses NodeSelection, the selection here is a TextSelection.
    // We need special handling so that the navigation around an equation behaves
    // like you would expect - selection of the equation itself, not some text hidden
    // "behind" it.
    handleEquationArrowKey(view, event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false
        if (event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return false
        const { state } = view
        const sel = state.selection
        if (!(sel instanceof TextSelection) || !sel.empty) return false
        const dir = event.key === 'ArrowLeft' ? -1 : 1

        if (sel.$from.depth > 0 && sel.$from.parent.type.name === 'code_block') {
            const blockPos = sel.$from.before(sel.$from.depth)
            if (this.equationBlockAt(view, blockPos)) {
                const node = state.doc.nodeAt(blockPos)
                const targetPos = dir < 0 ? blockPos : blockPos + node.nodeSize
                if (targetPos < 0 || targetPos > state.doc.content.size) return false
                const newSel = Selection.near(state.doc.resolve(targetPos), dir)
                view.dispatch(state.tr.setSelection(newSel).scrollIntoView())
                return true
            }
        }

        const targetPos = sel.from + dir
        if (targetPos < 0 || targetPos > state.doc.content.size) return false
        let blockPos = null
        if (dir > 0) {
            const node = state.doc.nodeAt(targetPos)
            if (node && node.type.name === 'code_block') blockPos = targetPos
        } else {
            const $target = state.doc.resolve(targetPos)
            if ($target.depth === 0) {
                const before = $target.nodeBefore
                if (before && before.type.name === 'code_block') blockPos = targetPos - before.nodeSize
            }
        }
        if (blockPos === null || !this.equationBlockAt(view, blockPos)) return false
        const newSel = Selection.near(state.doc.resolve(blockPos + 1))
        view.dispatch(state.tr.setSelection(newSel).scrollIntoView())
        return true
    }

    // Delete/Backspace on (or adjacent to) an Equation-mode block removes the
    // WHOLE block atomically, like a selected image — not a single character of
    // its collapsed, invisible source text. This only applies when there's no
    // other node-level content to fall back to: if the cursor's own block is
    // ALSO a code_block, the normal join-with-previous (or delete-if-empty)
    // keymap behavior already does the right thing -- including keeping the
    // surviving block's language, math or otherwise -- and must run
    // instead of this atomic delete short-circuiting it.
    handleEquationDeleteKey(view, event) {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return false
        if (event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return false
        const { state } = view
        const sel = state.selection
        if (!(sel instanceof TextSelection) || !sel.empty) return false
        const dir = event.key === 'Backspace' ? -1 : 1

        if (sel.$from.depth > 0 && sel.$from.parent.type.name === 'code_block') {
            const blockPos = sel.$from.before(sel.$from.depth)
            const node = this.equationBlockAt(view, blockPos) && state.doc.nodeAt(blockPos)
            if (node) {
                view.dispatch(state.tr.delete(blockPos, blockPos + node.nodeSize).scrollIntoView())
                return true
            }
        }

        if (sel.$from.parent.type.name === 'code_block') return false

        const targetPos = sel.from + dir
        if (targetPos < 0 || targetPos > state.doc.content.size) return false
        if (dir < 0) {
            const $target = state.doc.resolve(targetPos)
            if ($target.depth !== 0) return false
            const before = $target.nodeBefore
            if (!before || before.type.name !== 'code_block') return false
            const blockPos = targetPos - before.nodeSize
            if (!this.equationBlockAt(view, blockPos)) return false
            view.dispatch(state.tr.delete(blockPos, targetPos).scrollIntoView())
            return true
        } else {
            const node = state.doc.nodeAt(targetPos)
            if (!node || node.type.name !== 'code_block') return false
            if (!this.equationBlockAt(view, targetPos)) return false
            view.dispatch(state.tr.delete(targetPos, targetPos + node.nodeSize).scrollIntoView())
            return true
        }
    }

    selectedEquationBlockPos(view) {
        const sel = view.state.selection
        if (!(sel instanceof TextSelection) || !sel.empty) return null
        if (sel.$from.depth === 0 || sel.$from.parent.type.name !== 'code_block') return null
        const blockPos = sel.$from.before(sel.$from.depth)
        return this.equationBlockAt(view, blockPos) ? blockPos : null
    }

    // Writes the whole node to the clipboard via view.serializeForClipboard, the
    // same method prosemirror-view's native copy handler uses on a real
    // NodeSelection's content() — needed here because the "selected" position is
    // a collapsed TextSelection (see handleEquationArrowKey), which that internal
    // handler bails out of immediately.
    handleEquationCopy(view, event) {
        const blockPos = this.selectedEquationBlockPos(view)
        if (blockPos === null) return false
        const node = view.state.doc.nodeAt(blockPos)
        if (!node) return false
        const slice = NodeSelection.create(view.state.doc, blockPos).content()
        const { dom, text } = view.serializeForClipboard(slice)
        event.clipboardData?.clearData()
        event.clipboardData?.setData('text/html', dom.innerHTML)
        event.clipboardData?.setData('text/plain', text)
        event.preventDefault()
        return false
    }

    handleEquationCut(view, event) {
        const blockPos = this.selectedEquationBlockPos(view)
        if (blockPos === null) return false
        this.handleEquationCopy(view, event)
        const node = view.state.doc.nodeAt(blockPos)
        if (node) view.dispatch(view.state.tr.delete(blockPos, blockPos + node.nodeSize).scrollIntoView().setMeta('uiEvent', 'cut'))
        return false
    }

    // Registered via handleDOMEvents.paste, not the handlePaste prop:
    // EditorView.someProp checks direct view props (where markupeditor-base's
    // own generic code_block handlePaste lives) before any plugin's, so a
    // plugin-level handlePaste here would never actually run first.
    handleEquationPaste(view, event) {
        const blockPos = this.selectedEquationBlockPos(view)
        if (blockPos === null) return false
        const node = view.state.doc.nodeAt(blockPos)
        if (!node) return false
        const data = event.clipboardData
        if (!data) return false
        const text = data.getData('text/plain') || data.getData('Text')
        const html = data.getData('text/html')
        const contentSel = TextSelection.create(view.state.doc, blockPos + 1, blockPos + node.nodeSize - 1)
        const slice = __parseFromClipboard(view, text, html, false, contentSel.$from)
        if (!slice) return false
        const tr = view.state.tr.setSelection(contentSel).replaceSelection(slice)
        view.dispatch(tr.scrollIntoView())
        event.preventDefault()
        return false
    }

    createPlugin() {
        return new Plugin({
            props: {
                handleKeyDown: (view, event) => this.handleEquationArrowKey(view, event) || this.handleEquationDeleteKey(view, event),
                handleDOMEvents: {
                    copy: (view, event) => this.handleEquationCopy(view, event),
                    cut: (view, event) => this.handleEquationCut(view, event),
                    paste: (view, event) => this.handleEquationPaste(view, event)
                }
            },
            view: (editorView) => {
                // WebKit can't place a caret inside zero-size (font-size: 0) text, so
                // it falls back to painting one at the nearest non-collapsed content
                // instead — scoping caret-color to the editor root (not the hidden
                // text itself) is the actual fix, matching the
                // .ProseMirror-hideselection convention used elsewhere in this codebase.
                const syncCaretClass = (v) => {
                    const sel = v.state.selection
                    let hideCaret = false
                    if (sel instanceof TextSelection && sel.$from.depth > 0 && sel.$from.parent.type.name === 'code_block') {
                        hideCaret = !!this.equationBlockAt(v, sel.$from.before(sel.$from.depth))
                    }
                    v.dom.classList.toggle(HIDE_CARET_CLASS, hideCaret)
                }
                syncCaretClass(editorView)

                return { update: syncCaretClass }
            }
        })
    }

    // A non-math instance can still see a language change TO math
    // later (the Language dialog mutates node.attrs.language on the same node
    // identity, so ProseMirror calls update() on the EXISTING instance rather
    // than reconsulting the factory) — the instance's class (CodeView, or another
    // plugin's wrapped variant) has no reason to know about math, so this
    // wraps whichever instance the delegate chain produced, on the constructed
    // object itself, not its class. update() returning false is what tells
    // ProseMirror to discard this one instance and ask the factory again — a
    // per-node rebuild, not a whole-document redraw.
    wrapForMathUpgrade(instance) {
        const delegateUpdate = instance.update.bind(instance)
        instance.update = (node) => isMathLanguage(node.attrs.language) ? false : delegateUpdate(node)
        return instance
    }

    // Delegates to whatever's already installed for code_block, not assumed to
    // be CodeView specifically — composable with any other independently-loaded
    // code_block NodeView plugin.
    makeCodeBlockFactory(originalFactory, languageDialog, mathViewOptions = {}) {
        return (node, view, getPos) => {
            if (isMathLanguage(node.attrs.language)) {
                return new MathView(node, view, getPos, languageDialog, mathViewOptions)
            }
            return this.wrapForMathUpgrade(originalFactory(node, view, getPos))
        }
    }

    // On macOS, Cmd+V never reaches the DOM as a paste event at all: NSResponder's
    // paste(_:) (MarkupWKWebView.swift) reads NSPasteboard directly and, whenever
    // the selection is inside a <pre>, calls MU.pasteCode(text) via
    // executeJavaScript — bypassing handleDOMEvents.paste (and handleEquationPaste)
    // entirely. MU.pasteCode itself is a plain
    // view.dispatch(view.state.tr.insertText(text)) at the current (collapsed)
    // selection, with no notion of "this code_block is atomically selected and
    // should have its whole content replaced" — landing the pasted text at the
    // very start of an Equation-mode block's content instead of replacing it.
    // Wrapping MU.pasteCode itself (not modifying it in markupeditor-base, which
    // has no reason to know about math) catches this regardless of which path
    // (native Swift injection or a real DOM paste event, wherever one does still
    // fire) invoked it.
    wrapPasteCodeForEquation(view) {
        const originalPasteCode = MU.pasteCode
        MU.pasteCode = (text) => {
            const blockPos = this.selectedEquationBlockPos(view)
            if (blockPos === null) return originalPasteCode(text)
            const node = view.state.doc.nodeAt(blockPos)
            const from = blockPos + 1
            const to = blockPos + node.nodeSize - 1
            const tr = text ? view.state.tr.replaceWith(from, to, view.state.schema.text(text)) : view.state.tr.delete(from, to)
            view.dispatch(tr.scrollIntoView())
        }
    }

    // Wires this plugin into the currently active editor view: adopts the
    // math stylesheet, installs the code_block NodeView factory override,
    // wraps MU.pasteCode, registers with markupeditor-base's plugin registry,
    // and adds the keyboard/clipboard Plugin to the editor state.
    install() {
        registerDiagramRenderer('math', (source) => renderMathForExport(source), { plugin: 'Math', noun: 'equation' })

        const view = MU.activeView()
        if (!view) return

        this.adoptMathStyles(view)

        const codeBlockFactory = this.makeCodeBlockFactory(view.props.nodeViews.code_block, MU.languageDialog)
        view.setProps({ nodeViews: { ...view.props.nodeViews, code_block: codeBlockFactory } })
        this.wrapPasteCodeForEquation(view)

        // We need to register the codeview plugin so that isRecognizedLanguage returns
        // true when used in the LanguageDialogItem of markupeditor-base
        registerCodeView(pkg.markupeditor)

        const plugin = this.createPlugin()
        view.updateState(view.state.reconfigure({ plugins: [plugin, ...view.state.plugins] }))
    }
}

export const mathPlugin = new MathPlugin()

mathPlugin.install()
