/*! markupeditor-plugin {"name":"Metadata","type":"codeview"} */
import { PluginKey, MU, Plugin } from './markup-editor.js';

const sheet = new CSSStyleSheet();sheet.replaceSync("/* Allow the PDF exporter to hide the bar when the block is selected,\n   matching codeview-htmlfrontmatter's equivalent rule. */\n#editor.Markup-exporting .metadata-bar {\n  display: none;\n}\n\n.metadata-block {\n  display: flex;\n  flex-direction: column;\n  background: none;\n  border: none;\n  padding: 0;\n}\n\n.metadata-bar {\n  order: -1;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  padding: 4px 8px;\n  cursor: pointer;\n  user-select: none;\n  background: var(--Markup-secondary-background, #eee);\n  border-radius: 4px 4px 0 0;\n  font-size: 0.85rem;\n  font-weight: 600;\n}\n\n@media (prefers-color-scheme: dark) {\n  .metadata-bar {\n    background: var(--Markup-secondary-background, #333);\n  }\n}\n\n.metadata-disclosure {\n  display: inline-block;\n  width: 0;\n  height: 0;\n  border-style: solid;\n  border-width: 5px 0 5px 7px;\n  border-color: transparent transparent transparent currentColor;\n  transition: transform 0.1s ease;\n}\n\n.metadata-disclosure-collapsed {\n  transform: rotate(0deg);\n}\n\n.metadata-disclosure:not(.metadata-disclosure-collapsed) {\n  transform: rotate(90deg);\n}\n\n.metadata-content {\n  background: var(--Markup-secondary-background, #eee);\n  border-radius: 0 0 4px 4px;\n  padding: 8px;\n  margin-bottom: 8px;\n}\n\n@media (prefers-color-scheme: dark) {\n  .metadata-content {\n    background: var(--Markup-secondary-background, #333);\n  }\n}\n\n.metadata-content-collapsed {\n  display: none;\n}\n");

// Separate module so both metadataview.js (reads/dispatches collapse state)
// and metadataplugin.js (owns the Plugin whose state this keys into) can
// import it without a circular dependency between the two.
const metadataPluginKey = new PluginKey('metadata');

const BAR_CLASS = 'metadata-bar';
const DISCLOSURE_CLASS = 'metadata-disclosure';
const DISCLOSURE_COLLAPSED_CLASS = 'metadata-disclosure-collapsed';
const LABEL_CLASS = 'metadata-label';
const CONTENT_CLASS = 'metadata-content';
const CONTENT_COLLAPSED_CLASS = 'metadata-content-collapsed';
const BLOCK_CLASS = 'metadata-block';

// Instances register themselves in the constructor, deregister in
// destroy(). ProseMirror does not call a NodeView's update() for a pure
// position shift, so position and collapse-state sync run from the
// Plugin's view-update hook instead, which fires on every transaction.
const liveInstances = new Set();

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
class MetadataView extends MU.CodeView {
    constructor(node, view, getPos, languageDialog) {
        super(node, view, getPos, languageDialog);
        this.getPos = getPos;
        this.node = node;
        this.mode = 'source';
        this.isActive = false;
        this.positionValid = true; // factory only ever constructs this when getPos() === 0 already holds

        liveInstances.add(this);

        this.bar = document.createElement('div');
        this.bar.className = BAR_CLASS;
        this.bar.contentEditable = 'false';

        this.disclosure = document.createElement('span');
        this.disclosure.className = DISCLOSURE_CLASS;

        this.label = document.createElement('span');
        this.label.className = LABEL_CLASS;
        this.label.textContent = 'Metadata';

        this.bar.appendChild(this.disclosure);
        this.bar.appendChild(this.label);
        this.bar.addEventListener('mousedown', (e) => {
            if (e.button > 0 || e.ctrlKey) return // a click for the context menu
            e.preventDefault();
            e.stopPropagation(); // don't also let ProseMirror reposition the selection from this click
            this.toggleCollapsed();
        });

        this.content = document.createElement('div');
        this.content.className = CONTENT_CLASS;

        // contentDOM starts as a child of dom (base CodeView constructor);
        // appendChild here moves it into content.
        // The bar follows content in the DOM and is shown first by CSS. WebKit cannot start a
        // selection (Select All, for one) ahead of a non-editable element that is the first
        // thing in the first block, so editable text has to come first.
        this.dom.classList.add(BLOCK_CLASS);
        this.dom.appendChild(this.content);
        this.dom.appendChild(this.bar);
        this.content.appendChild(this.contentDOM);

        this.syncCollapsedFromPluginState();
    }

    update(node) {
        const handled = super.update(node);
        if (!handled) return false
        this.node = node;
        return true
    }

    // The language-change guard lives in MetadataPlugin's appendTransaction
    // hook, so this view never needs to check node.attrs.language itself.
    setActive(isActive) {
        // Does not call super.setActive -- suppresses the inherited Language tab.
        this.isActive = isActive;
    }

    destroy() {
        liveInstances.delete(this);
        super.destroy();
    }

    // Called from the Plugin's view-update hook on every transaction, since
    // a pure position shift never reaches update() (see class doc comment).
    static checkAllPositions() {
        for (const instance of liveInstances) {
            if (instance.getPos() !== 0) instance.forcePlainOnly();
        }
    }

    static syncAllCollapsedState() {
        for (const instance of liveInstances) instance.syncCollapsedFromPluginState();
    }

    // Idempotent, one-way: once no longer at position 0, this instance
    // never shows the bar chrome again. Undo back to position
    // 0 constructs a fresh instance via the factory.
    forcePlainOnly() {
        if (!this.positionValid) return
        this.positionValid = false;
        this.dom.appendChild(this.contentDOM); // re-parent back under dom directly -- it currently lives inside content, which is about to be removed
        if (this.dom.contains(this.bar)) this.dom.removeChild(this.bar);
        if (this.dom.contains(this.content)) this.dom.removeChild(this.content);
        this.dom.classList.remove(BLOCK_CLASS);
    }

    toggleCollapsed() {
        if (!this.positionValid) return
        const current = metadataPluginKey.getState(this.view.state)?.collapsed ?? false;
        this.view.dispatch(this.view.state.tr.setMeta(metadataPluginKey, { collapsed: !current }));
    }

    syncCollapsedFromPluginState() {
        if (!this.positionValid) return
        const collapsed = metadataPluginKey.getState(this.view.state)?.collapsed ?? false;
        this.disclosure.classList.toggle(DISCLOSURE_COLLAPSED_CLASS, collapsed);
        this.content.classList.toggle(CONTENT_COLLAPSED_CLASS, collapsed);
    }
}

const METADATA_LANGUAGE = 'metadata';

// Matched trimmed and case-insensitively, as the metadata codeview does.
function isMetadataLanguage(language) {
    return (language ?? '').trim().toLowerCase() === METADATA_LANGUAGE
}

class MetadataPlugin {

    adoptMetadataStyles(view) {
        const root = view.dom.getRootNode();
        if (!root.adoptedStyleSheets?.includes(sheet)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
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
        const delegateUpdate = instance.update.bind(instance);
        instance.update = (node) => (isMetadataLanguage(node.attrs.language) && getPos() === 0) ? false : delegateUpdate(node);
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
                    const meta = tr.getMeta(metadataPluginKey);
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
                const oldFirst = oldState.doc.firstChild;
                const wasMetadata = oldFirst && oldFirst.type.name === 'code_block' && isMetadataLanguage(oldFirst.attrs.language);
                if (!wasMetadata) return null
                const first = newState.doc.firstChild;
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
                    MetadataView.checkAllPositions();
                    MetadataView.syncAllCollapsedState();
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
        const view = MU.activeView();
        if (!view) return

        this.adoptMetadataStyles(view);

        const codeBlockFactory = this.makeCodeBlockFactory(view.props.nodeViews.code_block, MU.languageDialog);
        view.setProps({ nodeViews: { ...view.props.nodeViews, code_block: codeBlockFactory } });

        const plugin = this.createPlugin();
        view.updateState(view.state.reconfigure({ plugins: [plugin, ...view.state.plugins] }));
    }
}

const metadataPlugin = new MetadataPlugin();

metadataPlugin.install();

export { MetadataPlugin, isMetadataLanguage, metadataPlugin };
