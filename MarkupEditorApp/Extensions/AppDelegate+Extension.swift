//
//  AppDelegate+Extension.swift
//  MarkupEditorApp
//

import AppKit
import OSLog
import MarkupEditor
import MarkupEditorAppLib
internal import WebKit

private let diagramLogger = Logger(subsystem: "com.stevengharris.MarkupEditorApp", category: "Control")

/// The editor's context menu, built from the same items as the menu bar.
extension AppDelegate {

    /// Change the menu WebKit is about to show for `webView` into the editor's.
    func customizeContextMenu(_ menu: NSMenu, in webView: MarkupWKWebView) {
        #if DEBUG
        let includesInspector = true
        #else
        let includesInspector = false
        #endif
        applyContextMenu(to: menu, for: contextTargets.take(), toolbar: ToolbarConfig.fromDefaults(), webView: webView,
                         includesInspector: includesInspector)
        contextMenu = menu
        refreshContextMenu()
    }

    /// Make the open context menu's items follow the editor's selection state.
    func refreshContextMenu() {
        guard let menu = contextMenu else { return }
        refreshEditorCommands(in: menu.items, disabled: MarkupEditor.selectionState.disabledCommands)
    }

    /// Set whether the items, and those in their submenus, that run a command the editor reports on are enabled.
    func refreshEditorCommands(in items: [NSMenuItem], disabled: Set<String>) {
        for item in items {
            if let submenu = item.submenu { refreshEditorCommands(in: submenu.items, disabled: disabled) }
            let command = (item.representedObject as? String).flatMap(Self.editorCommandName(for:)) ?? MarkupWKWebView.commandName(for: item.action)
            if let command { item.isEnabled = !disabled.contains(command) }
        }
    }

    /// Change `menu`, as WebKit made it, into the one for a click on `target`.
    func applyContextMenu(to menu: NSMenu, for target: ContextTarget?, toolbar: ToolbarConfig, webView: MarkupWKWebView,
                          includesInspector: Bool) {
        switch target?.area {
        case .field:
            ContextMenuLayout.restrictInspector(in: menu, includesInspector: includesInspector)
        case .controls:
            ContextMenuLayout.clear(menu, includesInspector: includesInspector)
        case .document, .rendered, nil:
            // The menu is not validated as it opens: its items follow the editor's selection state, as it is when the menu is built
            // and as it changes while the menu is open.
            menu.autoenablesItems = false
            let sections = contextMenuSections(for: target, toolbar: toolbar, webView: webView)
            ContextMenuLayout.apply(to: menu, sections: sections, includesInspector: includesInspector)
        }
    }

    /// Listen for what is right-clicked in `webView`.
    func receiveContextTargets(from webView: MarkupWKWebView) {
        contextTargets.attach(to: webView.configuration.userContentController) { [weak webView] in
            guard let webView else { return }
            // A right-click can move the selection, and what pastes and the menus do depends on knowing it.
            Task {
                let state = await webView.getSelectionState()
                MarkupEditor.selectionState.reset(from: state)
                await AppControl.shared.refreshPendingSuggestions(ifPending: true)
            }
        }
    }

    /// Paste the clipboard's text as written into whatever is being edited.
    @objc func pasteAndMatchStyle(_ sender: Any?) {
        if let textView = focusedTextView {
            textView.pasteAsPlainText(sender)
            return
        }
        guard !suggestionsState().sourceShowing, documentWindowIsKey, let webView = MarkupEditor.selectedWebView,
              let text = pasteboard.string(forType: .string) else { return }
        Task {
            // Without a selection in the document, as in the search field, the web view's own paste applies.
            guard await webView.getSelectionState().valid else {
                webView.pasteAsPlainText(sender)
                return
            }
            await webView.pasteLiteralText(text)
        }
    }

    /// The source view's context menu: the document commands that apply there, above the text view's own menu.
    /// - Parameter base: The text view's standard menu, which is copied.
    func sourceContextMenu(base: NSMenu?) -> NSMenu {
        let menu = base?.copy() as? NSMenu ?? NSMenu()
        // The text view keeps the menu, so the Shortcuts are listed each time the submenu opens. It is filled now
        // too, since a text view drops an item whose submenu is empty.
        let shortcutsMenu = NSMenu(title: "Run Shortcut")
        shortcutsMenu.delegate = self
        populateShortcutsMenu(shortcutsMenu)
        let items = [buildToggleSourceItem(), buildRunShortcutItem(submenu: shortcutsMenu)]
        ContextMenuLayout.apply(to: menu, sections: [items], includesInspector: false)
        return menu
    }

    /// The items to show above the ones kept from WebKit, in sections.
    /// - Parameter target: What was clicked, or nil if unknown, which leaves out the items specific to it.
    func contextMenuSections(for target: ContextTarget?, toolbar: ToolbarConfig, webView: MarkupWKWebView) -> [[NSMenuItem]] {
        // A block selected through what a codeview shows in place of its source can only be cut or copied.
        if let target, target.area == .rendered {
            var sections = [Array(clipboardItems(for: target, webView: webView).prefix(2))]
            if target.diagram != nil { sections.append(diagramItems()) }
            return sections + [documentItems()]
        }
        var sections: [[NSMenuItem]] = []
        if let target { sections += targetSections(for: target, toolbar: toolbar) }
        sections.append(clipboardItems(for: target, webView: webView))
        if let formatMenu = buildFormatMenu(from: toolbar) {
            let formatItems = detachedItems(of: formatMenu)
            direct(formatItems, to: webView)
            sections += formatItems.split { $0.isSeparatorItem }.map { Array($0) }
        }
        sections.append(documentItems())
        return sections
    }

    private func targetSections(for target: ContextTarget, toolbar: ToolbarConfig) -> [[NSMenuItem]] {
        var sections: [[NSMenuItem]] = []
        if let link = target.link { sections.append(linkItems(for: link)) }
        if target.diagram != nil { sections.append(diagramItems()) }
        if target.image { sections.append([jsMenuItem(title: "Edit Image…", js: "MU.openImageDialog()", modifierMask: [])]) }
        if target.table, let table = buildTableSubmenuItem(from: toolbar).submenu {
            // Creating a table inside a table is not offered.
            for item in table.items where item.title == "Create" { table.removeItem(item) }
            let item = NSMenuItem(title: "Table", action: nil, keyEquivalent: "")
            item.submenu = table
            sections.append([item])
        }
        if target.suggestion {
            // These are enabled whatever the editor last reported, since the click has just selected the suggestion.
            sections.append([
                contextItem("Accept+Next", #selector(runContextJS(_:)), "MU.acceptAndNextSuggestion()"),
                contextItem("Reject+Next", #selector(runContextJS(_:)), "MU.rejectAndNextSuggestion()"),
            ])
        }
        return sections
    }

    private func diagramItems() -> [NSMenuItem] {
        [contextItem("Copy Image", #selector(copyDiagram(_:)), nil)]
    }

    /// Put the selected code block, rendered by its codeview, on the pasteboard as a PNG.
    @objc private func copyDiagram(_ sender: NSMenuItem) {
        guard let webView = MarkupEditor.selectedWebView else { return }
        Task {
            do {
                let data = try await webView.copyableDiagram()
                pasteboard.clearContents()
                pasteboard.setData(data, forType: .png)
            } catch {
                NSSound.beep()
                diagramLogger.error("Could not copy the block as an image: \(error.localizedDescription)")
            }
        }
    }

    private func linkItems(for link: String) -> [NSMenuItem] {
        var items: [NSMenuItem] = []
        if link.hasPrefix("#") {
            // A link with nothing after the # goes nowhere.
            if link.count > 1, let id = javaScriptString(String(link.dropFirst())) {
                items.append(contextItem("Go to Heading", #selector(goToContextHeading(_:)), "MU.goToHeading(\(id))"))
            }
        } else if let url = URL(string: link), url.scheme != nil, URLHelper.canOpen(url) {
            // A relative link has no address another app can open.
            items.append(contextItem("Open Link", #selector(openContextLink(_:)), url))
        }
        items.append(contextItem("Copy Link", #selector(copyContextLink(_:)), link))
        // These select the whole link as they run, whatever was selected. Each must be one expression,
        // since the editor runs it as the value of a return.
        items.append(contextItem("Edit Link…", #selector(runContextJS(_:)), "MU.editContextLink()"))
        items.append(contextItem("Remove Link", #selector(runContextJS(_:)), "MU.removeContextLink()"))
        return items
    }

    /// `value` as a JavaScript string literal, or nil if it cannot be encoded.
    private func javaScriptString(_ value: String) -> String? {
        guard let data = try? JSONEncoder().encode(value) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private func clipboardItems(for target: ContextTarget?, webView: MarkupWKWebView) -> [NSMenuItem] {
        let items = [
            NSMenuItem(title: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x"),
            NSMenuItem(title: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c"),
            NSMenuItem(title: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v"),
            contextItem("Paste and Match Style", #selector(pasteAndMatchStyle(_:)), nil),
        ]
        // The shortcuts are the Edit menu's, shown here for reference.
        items[3].keyEquivalent = "v"
        items[3].keyEquivalentModifierMask = [.command, .option, .shift]
        // WebKit's menu does not validate its items, so what cannot be done is disabled here.
        let canCopy = target.map { $0.selection || $0.image } ?? true
        for item in items.prefix(2) { item.isEnabled = canCopy }
        items[2].isEnabled = pasteboardHasContent
        items[3].isEnabled = pasteboardHasText
        direct(items, to: webView)
        return items
    }

    /// Suggestions when some are pending, then the document commands.
    private func documentItems() -> [NSMenuItem] {
        var items: [NSMenuItem] = []
        let suggestions = suggestionsState()
        if suggestions.enabled && suggestions.pending > 0 { items.append(buildSuggestionsSubmenuItem()) }
        items.append(buildToggleSourceItem())

        let shortcutsMenu = NSMenu(title: "Run Shortcut")
        populateShortcutsMenu(shortcutsMenu)
        items.append(buildRunShortcutItem(submenu: shortcutsMenu))

        let exportMenu = NSMenu(title: "Export")
        populateExportMenu(exportMenu)
        items.append(buildExportItem(submenu: exportMenu))
        return items
    }

    private func detachedItems(of menu: NSMenu) -> [NSMenuItem] {
        let items = menu.items
        menu.removeAllItems()
        return items
    }

    /// Send the editor's commands to `webView` instead of whatever has focus.
    private func direct(_ items: [NSMenuItem], to webView: MarkupWKWebView) {
        for item in items {
            if item.target == nil, let action = item.action, webView.responds(to: action) { item.target = webView }
            if let submenu = item.submenu { direct(submenu.items, to: webView) }
        }
    }

    private func contextItem(_ title: String, _ action: Selector, _ value: Any?) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: "")
        item.target = self
        item.representedObject = value
        return item
    }

    @objc private func runContextJS(_ sender: NSMenuItem) {
        executeMenuJS(sender)
    }

    /// Move to a heading, then bring the app's idea of the selection up to date, since the editor's script
    /// does not report a selection it moves itself.
    @objc private func goToContextHeading(_ sender: NSMenuItem) {
        guard let js = sender.representedObject as? String, let webView = MarkupEditor.selectedWebView else { return }
        webView.executeJavaScript(js) { _, _ in
            Task { @MainActor in
                MarkupEditor.selectionState.reset(from: await webView.getSelectionState())
            }
        }
    }

    @objc private func openContextLink(_ sender: NSMenuItem) {
        guard let url = sender.representedObject as? URL, URLHelper.canOpen(url) else { return }
        URLHelper.open(url)
    }

    @objc private func copyContextLink(_ sender: NSMenuItem) {
        guard let link = sender.representedObject as? String else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(link, forType: .string)
    }
}

extension AppDelegate: NSMenuDelegate {
    func menuNeedsUpdate(_ menu: NSMenu) {
        if menu.title == "Edit" {
            menu.items.first { $0.title == "Suggestions" }?.isHidden = !suggestionsState().enabled
            return
        }
        if menu.title == "File" {
            // Without its submenu, Export shows as disabled while the source view is showing. Giving the
            // submenu back does not enable it again, so that is set too.
            if let export = menu.items.first(where: { $0.title == "Export" }) {
                let showing = suggestionsState().sourceShowing
                export.submenu = showing ? nil : exportSubmenu
                export.isEnabled = !showing
            }
            return
        }
        if menu.title == "Run Shortcut" {
            populateShortcutsMenu(menu)
            return
        }
        guard menu === openRecentMenu else { return }
        menu.removeAllItems()
        let urls = NSDocumentController.shared.recentDocumentURLs
        if urls.isEmpty {
            let empty = NSMenuItem(title: "No Recent Documents", action: nil, keyEquivalent: "")
            empty.isEnabled = false
            menu.addItem(empty)
        } else {
            for url in urls {
                let item = NSMenuItem(
                    title: url.lastPathComponent,
                    action: #selector(openRecentDocument(_:)),
                    keyEquivalent: ""
                )
                item.representedObject = url
                item.target = self
                let icon = NSWorkspace.shared.icon(forFile: url.path(percentEncoded: false))
                icon.size = NSSize(width: 16, height: 16)
                item.image = icon
                menu.addItem(item)
            }
            menu.addItem(.separator())
        }
        let clearItem = NSMenuItem(
            title: "Clear Menu",
            action: #selector(clearRecentDocuments(_:)),
            keyEquivalent: ""
        )
        clearItem.target = self
        menu.addItem(clearItem)
    }
}
