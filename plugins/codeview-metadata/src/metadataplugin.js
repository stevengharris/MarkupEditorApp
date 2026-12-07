import { MU, Plugin } from "markupeditor"
import metadataStyle from "../styles/metadata.css" with { type: "css" }
import { MetadataView } from "./metadataview.js"
import { METADATA_LANGUAGE, isMetadataLanguage } from "markupeditor-plugin-kit/metadata"
import { metadataPluginKey } from "./metadatapluginkey.js"

export { isMetadataLanguage }

export class MetadataPlugin {

    adoptMetadataStyles(view) {
        const root = view.dom.getRootNode()
        if (!root.adoptedStyleSheets?.includes(metadataStyle)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, metadataStyle]
        }
    }

    // Delegates to whatever's already installed for code_block, not assumed
    // to be CodeView specifically -- same composability contract
    // HTMLFrontMatterPlugin/MermaidPlugin follow.
    makeCodeBlockFactory(originalFactory, languageDialog) {
        return (node, view, getPos) => {
            if (isMetadataLanguage(node.attrs.language) && getPos() === 0) {
                return new MetadataView(node, view, getPos, languageDialog)
            }
            return this.wrapForMetadataUpgrade(originalFactory(node, view, getPos), getPos)
        }
    }

    // A non-metadata instance can still see a language change TO "metadata"
    // later (the Language dialog / Source-view fence typing mutates
    // node.attrs.language on the same node identity, so ProseMirror calls
    // update() on the existing instance rather than reconsulting the
    // factory). update() returning false tells ProseMirror to discard this
    // instance and ask the factory again, which (now metadata-language,
    // and only if also at position 0) builds a MetadataView. Mirrors
    // HTMLFrontMatterPlugin.wrapForHTMLFrontMatterUpgrade.
    wrapForMetadataUpgrade(instance, getPos) {
        const delegateUpdate = instance.update.bind(instance)
        instance.update = (node) => (isMetadataLanguage(node.attrs.language) && getPos() === 0) ? false : delegateUpdate(node)
        return instance
    }

    createPlugin() {
        return new Plugin({
            key: metadataPluginKey,
            state: {
                init: () => ({ collapsed: false }),
                // A whole-document load (MU.setHTML) dispatches its
                // replace-content transaction with addToHistory: false --
                // the only production path that does. Detecting it resets
                // collapse to expanded for the new document, since this
                // Plugin's state persists across document loads and would
                // otherwise carry a prior document's collapse choice into
                // the next one.
                apply: (tr, value) => {
                    if (tr.getMeta('addToHistory') === false) return { collapsed: false }
                    const meta = tr.getMeta(metadataPluginKey)
                    if (meta && typeof meta.collapsed === 'boolean') return { collapsed: meta.collapsed }
                    return value
                }
            },
            // appendTransaction, not view.update: composes the corrective
            // change into the same resulting state as the transaction that
            // tried to make it, so there is never a committed state where
            // the position-0 block's language differs from "metadata".
            // view.update (a separate, later dispatch, the mechanism
            // HTMLFrontMatterPlugin uses for its own weaker position handling)
            // cannot give this guarantee.
            appendTransaction(transactions, oldState, newState) {
                if (!transactions.some(tr => tr.docChanged)) return null
                // A document load replaces the whole content, so its first block is not a language change.
                if (transactions.some(tr => tr.getMeta('addToHistory') === false)) return null
                const oldFirst = oldState.doc.firstChild
                const wasMetadata = oldFirst && oldFirst.type.name === 'code_block' && isMetadataLanguage(oldFirst.attrs.language)
                if (!wasMetadata) return null
                const first = newState.doc.firstChild
                if (!first || first.type.name !== 'code_block') return null // deletion/displacement -- not this guard's concern
                if (isMetadataLanguage(first.attrs.language)) return null
                return newState.tr.setNodeMarkup(0, undefined, { ...first.attrs, language: METADATA_LANGUAGE })
            },
            // Runs on every transaction, unlike a NodeView's own update(): the
            // position-0 enforcement, and the collapse-state sync, since a
            // meta-only transaction (the bar's click handler) touches no
            // document content and so never reaches any NodeView's update().
            view: () => ({
                update: () => {
                    MetadataView.checkAllPositions()
                    MetadataView.syncAllCollapsedState()
                }
            })
        })
    }

    // Wires this plugin into the active editor view: adopts the metadata
    // stylesheet, installs the code_block NodeView factory override, and
    // adds the position/guard/collapse-state Plugin to the editor state.
    // Deliberately does not call MU.registerPlugin -- keeping "metadata"
    // out of isRecognizedLanguage is what keeps it out of the toolbar's
    // Code Language submenu.
    install() {
        const view = MU.activeView()
        if (!view) return

        this.adoptMetadataStyles(view)

        const codeBlockFactory = this.makeCodeBlockFactory(view.props.nodeViews.code_block, MU.languageDialog)
        view.setProps({ nodeViews: { ...view.props.nodeViews, code_block: codeBlockFactory } })

        const plugin = this.createPlugin()
        view.updateState(view.state.reconfigure({ plugins: [plugin, ...view.state.plugins] }))
    }
}

export const metadataPlugin = new MetadataPlugin()

metadataPlugin.install()
