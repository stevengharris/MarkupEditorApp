import { MU, Selection } from 'markupeditor'
import { renderMath } from './render.js'

const TAB_CLASS = 'math-mode-toggle'
const TAB_ACTIVE_CLASS = 'math-mode-toggle-active'
const TAB_BELOW_CLASS = 'math-mode-toggle-below'
const EQUATION_SELECTED_CLASS = 'math-equation-selected'
const HIDDEN_CODE_CLASS = 'math-hidden-code'
const EQUATION_CLASS = 'math-equation'

export function isMathLanguage(language) {
    return (language ?? '').trim().toLowerCase() === 'math'
}

/**
 * NodeView for a code_block whose language is math. Extends MU.CodeView, adding Source and
 * Equation tabs and an equation box, all DOM siblings of contentDOM inside the <pre>. The mode
 * is instance state: switching it changes the DOM and dispatches no transaction.
 */
export class MathView extends MU.CodeView {
    constructor(node, view, getPos, languageDialog, { render = renderMath, reportError = MU.reportError } = {}) {
        super(node, view, getPos, languageDialog)
        this.getPos = getPos
        this.render = render
        this.reportError = reportError
        this.node = node

        this.mode = 'source'
        this.isActive = false
        this.svg = null // null when the last render failed
        this.lastRenderedText = null

        this.equationContainer = document.createElement('div')
        this.equationContainer.className = EQUATION_CLASS
        this.equationContainer.contentEditable = 'false'
        this.equationContainer.addEventListener('mousedown', (e) => {
            if (e.button > 0 || e.ctrlKey) return // a click for the context menu
            e.preventDefault()
            this.selectRenderedBlock()
        })

        this.sourceTab = this.buildModeTab('Source', 'source', () => this.setMode(true))
        this.equationTab = this.buildModeTab('Equation', 'equation', () => this.setMode(false))

        this.setMode(false)
    }

    // Selects the block while the equation stands in for its source, and says whether it did. A
    // click there uses this, as does a host showing a context menu for it.
    selectRenderedBlock() {
        if (this.mode !== 'equation') return false
        const pos = this.getPos()
        if (pos === undefined) return false
        this.view.dispatch(this.view.state.tr.setSelection(Selection.near(this.view.state.doc.resolve(pos + 1))))
        return true
    }

    update(node) {
        if (!super.update(node)) return false
        // Returning false has ProseMirror ask the factory for a different NodeView.
        if (!isMathLanguage(node.attrs.language)) return false
        this.node = node
        if (node.textContent !== this.lastRenderedText) {
            this.contentDOM.classList.toggle(HIDDEN_CODE_CLASS, this.mode === 'equation')
            if (this.mode === 'equation') this.ensureRendered()
        }
        return true
    }

    setActive(isActive) {
        super.setActive(isActive) // Language tab, via MU.CodeView
        this.isActive = isActive
        if (isActive) {
            const shouldBeBelow = !this.hasRoomAbove()
            for (const tab of [this.sourceTab, this.equationTab]) {
                if (!this.dom.contains(tab)) this.dom.appendChild(tab)
                tab.classList.toggle(TAB_BELOW_CLASS, shouldBeBelow)
            }
            this.positionTabs()
        } else {
            this.sourceTab.remove()
            this.equationTab.remove()
        }
        this.syncSelectedClass()
    }

    // ---- internals ----

    syncSelectedClass() {
        this.equationContainer.classList.toggle(EQUATION_SELECTED_CLASS, this.isActive && this.mode === 'equation')
    }

    buildModeTab(label, tabType, onClick) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = TAB_CLASS
        button.dataset.tab = tabType
        button.contentEditable = 'false'
        button.textContent = label
        button.addEventListener('mousedown', (e) => {
            e.preventDefault()
            e.stopPropagation()
            onClick()
        })
        return button
    }

    setMode(isSource) {
        const nextMode = isSource ? 'source' : 'equation'
        if (nextMode === this.mode) return
        this.mode = nextMode
        this.syncModeClasses()
        if (this.mode === 'equation') this.ensureRendered()
    }

    // Changing a class on contentDOM outside of update() is not covered by MU.CodeView's
    // ignoreMutation, and ProseMirror would rebuild the NodeView in a loop, so its observer is
    // stopped around the change. It does not exist yet during the view's first render.
    syncModeClasses() {
        this.view.domObserver?.stop()
        try {
            const isSource = this.mode === 'source'
            this.sourceTab.classList.toggle(TAB_ACTIVE_CLASS, isSource)
            this.equationTab.classList.toggle(TAB_ACTIVE_CLASS, !isSource)
            this.contentDOM.classList.toggle(HIDDEN_CODE_CLASS, !isSource)
            if (isSource) this.equationContainer.remove()
            else if (!this.dom.contains(this.equationContainer)) this.dom.appendChild(this.equationContainer)
        } finally {
            this.view.domObserver?.start()
        }
        this.syncSelectedClass()
    }

    // Deferred to a frame: tab widths are not known until painted.
    positionTabs() {
        requestAnimationFrame(() => {
            if (!this.dom.isConnected) return
            const gap = 4
            let right = gap
            if (this.tab && this.dom.contains(this.tab)) right = this.tab.offsetWidth + gap
            for (const tab of [this.equationTab, this.sourceTab]) {
                if (!this.dom.contains(tab)) continue
                tab.style.right = `${right}px`
                right += tab.offsetWidth + gap
            }
        })
    }

    // Falls back to Source for an empty block or a failed render. A failure is reported once,
    // when the text is first rendered.
    ensureRendered() {
        const text = this.node.textContent
        if (text.trim() === '') return this.setMode(true)
        if (text !== this.lastRenderedText) {
            this.lastRenderedText = text
            try {
                this.svg = this.render(text)
                this.equationContainer.innerHTML = this.svg
            } catch (error) {
                this.svg = null
                this.reportError('MathRenderError', error?.message ?? String(error), text, true)
            }
        }
        if (this.svg === null) this.setMode(true)
    }
}
