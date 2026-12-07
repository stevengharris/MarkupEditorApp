import { MU } from 'markupeditor'
import { metadataPluginKey } from './metadatapluginkey.js'

const BAR_CLASS = 'metadata-bar'
const DISCLOSURE_CLASS = 'metadata-disclosure'
const DISCLOSURE_COLLAPSED_CLASS = 'metadata-disclosure-collapsed'
const LABEL_CLASS = 'metadata-label'
const CONTENT_CLASS = 'metadata-content'
const CONTENT_COLLAPSED_CLASS = 'metadata-content-collapsed'
const BLOCK_CLASS = 'metadata-block'

// Instances register themselves in the constructor, deregister in
// destroy(). ProseMirror does not call a NodeView's update() for a pure
// position shift, so position and collapse-state sync run from the
// Plugin's view-update hook instead, which fires on every transaction.
const liveInstances = new Set()

/**
 * NodeView for a code_block with language "metadata" at document position 0
 * -- the shape a document's YAML frontmatter round-trips through while
 * being edited. Extends MU.CodeView: dom (<pre>) and contentDOM (<code>)
 * remain the Source editing surface; the inherited Language tab is
 * suppressed (see setActive).
 *
 * Adds a collapse/expand bar above the always-editable source text.
 *
 * Position enforcement mirrors HTMLFrontMatterView: once checkAllPositions()
 * observes getPos() !== 0, the instance permanently falls back to plain
 * code-block rendering via forcePlainOnly(). Unlike HTMLFrontMatterView, there
 * is no language-away check in update() -- MetadataPlugin's
 * appendTransaction guard already prevents node.attrs.language from ever
 * differing from "metadata" at position 0.
 */
export class MetadataView extends MU.CodeView {
    constructor(node, view, getPos, languageDialog) {
        super(node, view, getPos, languageDialog)
        this.getPos = getPos
        this.node = node
        this.mode = 'source'
        this.isActive = false
        this.positionValid = true // factory only ever constructs this when getPos() === 0 already holds

        liveInstances.add(this)

        this.bar = document.createElement('div')
        this.bar.className = BAR_CLASS
        this.bar.contentEditable = 'false'

        this.disclosure = document.createElement('span')
        this.disclosure.className = DISCLOSURE_CLASS

        this.label = document.createElement('span')
        this.label.className = LABEL_CLASS
        this.label.textContent = 'Metadata'

        this.bar.appendChild(this.disclosure)
        this.bar.appendChild(this.label)
        this.bar.addEventListener('mousedown', (e) => {
            if (e.button > 0 || e.ctrlKey) return // a click for the context menu
            e.preventDefault()
            e.stopPropagation() // don't also let ProseMirror reposition the selection from this click
            this.toggleCollapsed()
        })

        this.content = document.createElement('div')
        this.content.className = CONTENT_CLASS

        // contentDOM starts as a child of dom (base CodeView constructor);
        // appendChild here moves it into content.
        // The bar follows content in the DOM and is shown first by CSS. WebKit cannot start a
        // selection (Select All, for one) ahead of a non-editable element that is the first
        // thing in the first block, so editable text has to come first.
        this.dom.classList.add(BLOCK_CLASS)
        this.dom.appendChild(this.content)
        this.dom.appendChild(this.bar)
        this.content.appendChild(this.contentDOM)

        this.syncCollapsedFromPluginState()
    }

    update(node) {
        const handled = super.update(node)
        if (!handled) return false
        this.node = node
        return true
    }

    // The language-change guard lives in MetadataPlugin's appendTransaction
    // hook, so this view never needs to check node.attrs.language itself.
    setActive(isActive) {
        // Does not call super.setActive -- suppresses the inherited Language tab.
        this.isActive = isActive
    }

    destroy() {
        liveInstances.delete(this)
        super.destroy()
    }

    // Called from the Plugin's view-update hook on every transaction, since
    // a pure position shift never reaches update() (see class doc comment).
    static checkAllPositions() {
        for (const instance of liveInstances) {
            if (instance.getPos() !== 0) instance.forcePlainOnly()
        }
    }

    static syncAllCollapsedState() {
        for (const instance of liveInstances) instance.syncCollapsedFromPluginState()
    }

    // Idempotent, one-way: once no longer at position 0, this instance
    // never shows the bar chrome again. Undo back to position
    // 0 constructs a fresh instance via the factory.
    forcePlainOnly() {
        if (!this.positionValid) return
        this.positionValid = false
        this.dom.appendChild(this.contentDOM) // re-parent back under dom directly -- it currently lives inside content, which is about to be removed
        if (this.dom.contains(this.bar)) this.dom.removeChild(this.bar)
        if (this.dom.contains(this.content)) this.dom.removeChild(this.content)
        this.dom.classList.remove(BLOCK_CLASS)
    }

    toggleCollapsed() {
        if (!this.positionValid) return
        const current = metadataPluginKey.getState(this.view.state)?.collapsed ?? false
        this.view.dispatch(this.view.state.tr.setMeta(metadataPluginKey, { collapsed: !current }))
    }

    syncCollapsedFromPluginState() {
        if (!this.positionValid) return
        const collapsed = metadataPluginKey.getState(this.view.state)?.collapsed ?? false
        this.disclosure.classList.toggle(DISCLOSURE_COLLAPSED_CLASS, collapsed)
        this.content.classList.toggle(CONTENT_COLLAPSED_CLASS, collapsed)
    }
}
