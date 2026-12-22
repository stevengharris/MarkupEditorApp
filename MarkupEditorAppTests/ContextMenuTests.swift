//
//  ContextMenuTests.swift
//  MarkupEditorAppTests
//

import AppKit
import MarkupEditor
import MarkupEditorAppLib
import Testing
import WebKit
@testable import MarkupEditorApp

@MainActor
@Suite(.serialized)
struct ContextMenuTests {

    private let delegate = AppDelegate()
    private let webView = MarkupWKWebView()

    init() {
        delegate.keymap = KeymapConfig.fromDefaults()
        delegate.suggestionsState = { (enabled: false, sourceShowing: false, pending: 0, selected: false) }
    }

    private func target(area: ContextTarget.Area = .document, link: String? = nil, image: Bool = false, table: Bool = false, suggestion: Bool = false, selection: Bool = false, codeBlock: Bool = false) -> ContextTarget {
        ContextTarget(area: area, link: link, image: image, table: table, suggestion: suggestion, selection: selection, codeBlock: codeBlock)
    }

    /// The titles left in a menu like WebKit's after it is changed for a click on `target`.
    private func customized(for target: ContextTarget?) -> [String] {
        let menu = NSMenu()
        for (title, identifier) in [("Paste", "WKMenuItemIdentifierPaste"), ("Speech", "WKMenuItemIdentifierSpeechMenu")] {
            let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
            item.identifier = NSUserInterfaceItemIdentifier(identifier)
            menu.addItem(item)
        }
        delegate.applyContextMenu(to: menu, for: target, toolbar: ToolbarConfig.fromDefaults(), webView: webView, includesInspector: false)
        return menu.items.map { $0.isSeparatorItem ? "-" : $0.title }
    }

    @Test("A text field keeps the menu it was offered")
    func textField() {
        #expect(customized(for: target(area: .field)) == ["Paste", "Speech"])
    }

    @Test("The editor's controls get no menu")
    func controls() {
        #expect(customized(for: target(area: .controls)) == [])
    }

    @Test("A codeview's rendered block gets Cut, Copy and the document commands")
    func rendered() {
        #expect(customized(for: target(area: .rendered, selection: true)) == ["Cut", "Copy", "-"] + document + ["-", "Speech"])
    }

    @Test("Cut and Copy of a rendered block are enabled and act on the editor")
    func renderedClipboard() throws {
        let items = try #require(sections(for: target(area: .rendered, selection: true)).first)
        #expect(items.map(\.action) == [#selector(NSText.cut(_:)), #selector(NSText.copy(_:))])
        #expect(items.allSatisfy { $0.isEnabled && $0.target === webView })
    }

    private func sections(for target: ContextTarget?) -> [[NSMenuItem]] {
        delegate.contextMenuSections(for: target, toolbar: ToolbarConfig.fromDefaults(), webView: webView)
    }

    private func titles(for target: ContextTarget?) -> [[String]] {
        sections(for: target).map { $0.map(\.title) }
    }

    private let clipboard = ["Cut", "Copy", "Paste", "Paste and Match Style"]
    private let document = ["Toggle Source", "Run Shortcut", "Export"]

    @Test("Plain text gets the clipboard, Format menu and document commands")
    func plainText() {
        #expect(titles(for: target()) == [
            clipboard, ["Insert"], ["Style"], ["Bullets", "Numbers"], ["Indent", "Outdent"],
            ["Bold", "Italic", "Code", "Strikethrough"], document,
        ])
    }

    @Test("A link adds its commands first")
    func link() {
        #expect(titles(for: target(link: "https://example.com")).first == ["Open Link", "Copy Link", "Edit Link…", "Remove Link"])
    }

    @Test("A link to a heading goes to the heading instead of opening")
    func headingLink() throws {
        let items = try #require(sections(for: target(link: "#intro")).first)
        #expect(items.map(\.title) == ["Go to Heading", "Copy Link", "Edit Link…", "Remove Link"])
        #expect(items.first?.representedObject as? String == "MU.goToHeading(\"intro\")")
    }

    @Test("A link to nothing after the # offers no Go to Heading")
    func emptyHeadingLink() {
        #expect(titles(for: target(link: "#")).first == ["Copy Link", "Edit Link…", "Remove Link"])
    }

    @Test("A link that no app can open is not offered for opening", arguments: ["notes/other.md", "nosuchscheme://somewhere"])
    func unopenableLink(link: String) {
        #expect(titles(for: target(link: link)).first == ["Copy Link", "Edit Link…", "Remove Link"])
    }

    @Test("Editing or removing a link runs one call that selects the whole link first")
    func linkCommandsSelectTheLink() throws {
        let items = try #require(sections(for: target(link: "https://example.com")).first)
        let commands = Dictionary(uniqueKeysWithValues: items.map { ($0.title, $0.representedObject as? String) })
        #expect(commands["Edit Link…"] == "MU.editContextLink()")
        #expect(commands["Remove Link"] == "MU.removeContextLink()")
    }

    @Test("An image, a table cell and a suggestion each add their commands")
    func specificTargets() {
        #expect(titles(for: target(image: true)).first == ["Edit Image…"])
        let table = sections(for: target(table: true)).first
        #expect(table?.map(\.title) == ["Table"])
        #expect(table?.first?.submenu?.items.map(\.title) == ["Add", "Delete"])
        #expect(titles(for: target(suggestion: true)).first == ["Accept+Next", "Reject+Next"])
    }

    @Test("Without a report there are no commands specific to the click")
    func unknownTarget() {
        #expect(titles(for: nil).first == clipboard)
    }

    @Test("Cut and Copy are disabled when nothing is selected", arguments: [false, true])
    func clipboardState(selection: Bool) throws {
        delegate.pasteboard = privatePasteboard(string: "text")
        let items = try #require(sections(for: target(selection: selection)).first)
        #expect(items.map(\.isEnabled) == [selection, selection, true, true])
        #expect(items.prefix(3).allSatisfy { $0.target === webView })
    }

    @Test("The clipboard items show the Edit menu's shortcuts")
    func clipboardShortcuts() throws {
        let items = try #require(sections(for: target()).first)
        #expect(items.map(\.keyEquivalent) == ["x", "c", "v", "v"])
        #expect(items.map(\.keyEquivalentModifierMask) == [.command, .command, .command, [.command, .option, .shift]])
    }

    @Test("Menu items that run editor JavaScript follow the commands the editor reports as not applying")
    func editorReportedCommands() {
        func items(in menu: NSMenu) -> [NSMenuItem] {
            menu.items.flatMap { [$0] + ($0.submenu.map(items(in:)) ?? []) }
        }
        let expected = [
            "MU.openImageDialog()": "image", "MU.insertHRule()": "hrule", "MU.insertTable(1, 1)": "tableCreate",
            "MU.addRow(\"BEFORE\")": "tableEdit", "MU.addCol(\"AFTER\")": "tableEdit", "MU.deleteTableArea(\"ROW\")": "tableEdit",
        ]
        let commands = items(in: delegate.buildMenu()).filter { expected.keys.contains($0.representedObject as? String ?? "") }
        #expect(Set(commands.compactMap { $0.representedObject as? String }) == Set(expected.keys))
        defer { MarkupEditor.selectionState.disabledCommands = [] }
        for command in Set(expected.values) {
            MarkupEditor.selectionState.disabledCommands = [command]
            for item in commands {
                let js = item.representedObject as? String ?? ""
                #expect(delegate.validateMenuItem(item) == (expected[js] != command), "\(js) with \(command) disabled")
            }
        }
        MarkupEditor.selectionState.disabledCommands = []
        #expect(commands.allSatisfy { delegate.validateMenuItem($0) })
    }

    @Test("The Create item of the Table menu is disabled while the selection is in a table")
    func createTableSubmenuIsDisabledInATable() throws {
        defer { MarkupEditor.selectionState.disabledCommands = [] }
        func items(in menu: NSMenu) -> [NSMenuItem] {
            menu.items.flatMap { [$0] + ($0.submenu.map(items(in:)) ?? []) }
        }
        let tableMenu = try #require(items(in: delegate.buildMenu()).first { $0.title == "Table" && $0.submenu != nil })
        let create = try #require(tableMenu.submenu?.items.first { $0.title == "Create" })
        let add = try #require(tableMenu.submenu?.items.first { $0.title == "Add" })
        defer { MarkupEditor.selectionState.table = false }
        MarkupEditor.selectionState.table = false
        MarkupEditor.selectionState.disabledCommands = []
        #expect(delegate.validateMenuItem(create), "enabled outside a table, as in a new document before any state is reported")
        MarkupEditor.selectionState.table = true
        #expect(!delegate.validateMenuItem(create), "disabled in a table")
        MarkupEditor.selectionState.table = false
        MarkupEditor.selectionState.disabledCommands = ["tableCreate"]
        #expect(!delegate.validateMenuItem(create), "disabled where no table can be created")
        #expect(create.action != nil)
        #expect(create.target === delegate)
        #expect(delegate.validateMenuItem(add), "Add stays enabled in a table")
    }

    @Test("Items follow the commands the editor reports as not applying, as the selection changes")
    func followsSelectionState() {
        defer { MarkupEditor.selectionState.disabledCommands = [] }
        func items(in menu: NSMenu) -> [NSMenuItem] {
            menu.items.flatMap { [$0] + ($0.submenu.map(items(in:)) ?? []) }
        }
        let titles = ["Bold", "Strikethrough", "Link", "Image", "Outdent", "Header 2", "Italic", "Horizontal Rule"]
        MarkupEditor.selectionState.disabledCommands = ["bold", "strikethrough", "link", "image", "outdent", "h2"]
        let menu = NSMenu()
        delegate.applyContextMenu(to: menu, for: target(), toolbar: ToolbarConfig.fromDefaults(), webView: webView, includesInspector: false)
        delegate.contextMenu = menu
        delegate.refreshContextMenu()
        let all = items(in: menu)
        func state() -> [Bool] { titles.map { title in all.first { $0.title == title }?.isEnabled ?? false } }
        #expect(!menu.autoenablesItems)
        #expect(state() == [false, false, false, false, false, false, true, true])
        // The selection moves while the menu is open.
        MarkupEditor.selectionState.disabledCommands = ["italic"]
        delegate.refreshContextMenu()
        #expect(state() == [true, true, true, true, true, true, false, true])
    }

    @Test("Pending suggestions add the Suggestions submenu")
    func pendingSuggestions() {
        delegate.suggestionsState = { (enabled: true, sourceShowing: false, pending: 2, selected: false) }
        #expect(titles(for: target()).last == ["Suggestions"] + document)
    }

    @Test("The source view's menu adds the document commands and drops Font")
    func sourceMenu() {
        let base = NSMenu()
        for title in ["Cut", "Font", "Speech"] { base.addItem(withTitle: title, action: nil, keyEquivalent: "") }
        let menu = delegate.sourceContextMenu(base: base)
        #expect(menu.items.map { $0.isSeparatorItem ? "-" : $0.title } == ["Toggle Source", "Run Shortcut", "-", "Cut", "Speech"])
        #expect(base.items.count == 3)
    }

    @Test("The source view's Run Shortcut submenu is filled from the start")
    func sourceShortcuts() throws {
        // A text view drops an item whose submenu is empty, before the submenu is asked to fill itself.
        let submenu = try #require(delegate.sourceContextMenu(base: nil).items.last?.submenu)
        #expect(submenu.numberOfItems > 0)
        #expect(submenu.delegate === delegate)
    }

    @Test("A text view offers Run Shortcut in the menu it is given")
    func sourceShortcutsInTextView() throws {
        let textView = NSTextView(frame: NSRect(x: 0, y: 0, width: 200, height: 100))
        textView.menu = delegate.sourceContextMenu(base: NSTextView.defaultMenu)
        let event = try #require(NSEvent.mouseEvent(with: .rightMouseDown, location: .zero, modifierFlags: [], timestamp: 0,
            windowNumber: 0, context: nil, eventNumber: 0, clickCount: 1, pressure: 1))
        let titles = textView.menu(for: event)?.items.map(\.title) ?? []
        #expect(titles.contains("Toggle Source"))
        #expect(titles.contains("Run Shortcut"))
    }

    @Test("The source view installs the app's menu on its text view")
    func sourceViewInstallsMenu() throws {
        _ = try #require(AppDelegate.shared)
        let textView = NSTextView(frame: NSRect(x: 0, y: 0, width: 200, height: 100))
        SourceView.installContextMenu(on: textView)
        let titles = textView.menu?.items.map(\.title) ?? []
        #expect(titles.contains("Toggle Source"))
        #expect(titles.contains("Run Shortcut"))
    }

    @Test("The editor view hands the menu WebKit made to the app")
    func editorViewForwardsMenu() throws {
        _ = try #require(AppDelegate.shared)
        let menu = NSMenu()
        let reload = NSMenuItem(title: "Reload", action: nil, keyEquivalent: "")
        reload.identifier = NSUserInterfaceItemIdentifier("WKMenuItemIdentifierReload")
        menu.addItem(reload)
        let event = try #require(NSEvent.mouseEvent(with: .rightMouseDown, location: .zero, modifierFlags: [], timestamp: 0,
            windowNumber: 0, context: nil, eventNumber: 0, clickCount: 1, pressure: 1))
        MarkupDocumentView().markupWillOpenContextMenu(webView, menu: menu, event: event)
        let titles = menu.items.map(\.title)
        #expect(!titles.contains("Reload"))
        #expect(titles.contains("Copy"))
    }

    @Test("Both menus send Paste and Match Style to the app, which inserts the text as written")
    func pasteAndMatchStyle() throws {
        let clipboard = try #require(sections(for: target()).first)
        let edit = try #require(delegate.buildMenu().items.compactMap(\.submenu).first { $0.title == "Edit" })
        for item in [clipboard.last, edit.items.first { $0.title == "Paste and Match Style" }] {
            #expect(item?.action == #selector(AppDelegate.pasteAndMatchStyle(_:)))
            #expect(item?.target === delegate)
        }
    }

    private func privatePasteboard(string: String?) -> NSPasteboard {
        let pasteboard = NSPasteboard(name: NSPasteboard.Name(UUID().uuidString))
        pasteboard.clearContents()
        if let string { pasteboard.setString(string, forType: .string) }
        return pasteboard
    }

    @Test("Both paste items are disabled while the clipboard holds nothing to paste")
    func pasteItemsNeedAClipboard() throws {
        delegate.pasteboard = privatePasteboard(string: nil)
        var items = try #require(sections(for: target()).first)
        #expect(items.suffix(2).map(\.isEnabled) == [false, false])

        delegate.pasteboard = privatePasteboard(string: "text")
        items = try #require(sections(for: target()).first)
        #expect(items.suffix(2).map(\.isEnabled) == [true, true])
    }

    @Test("An empty string on the clipboard is nothing to paste, but an image is")
    func emptyStringClipboard() {
        delegate.pasteboard = privatePasteboard(string: "")
        #expect(!delegate.pasteboardHasText)
        #expect(!delegate.pasteboardHasContent)
        delegate.pasteboard.setData(Data([0, 1, 2]), forType: .png)
        #expect(!delegate.pasteboardHasText)
        #expect(delegate.pasteboardHasContent)
    }

    @Test("Paste and Match Style needs text on the clipboard")
    func pasteAndMatchStyleNeedsText() {
        delegate.pasteboard = privatePasteboard(string: nil)
        #expect(!delegate.pasteboardHasText)
        let item = NSMenuItem(title: "Paste and Match Style", action: #selector(AppDelegate.pasteAndMatchStyle(_:)), keyEquivalent: "")
        #expect(!delegate.validateMenuItem(item))
        delegate.pasteboard = privatePasteboard(string: "text")
        #expect(delegate.pasteboardHasText)
    }

    @Test("Text is pasted as written, in a paragraph and in a code block")
    func literalPaste() async throws {
        let page = HeadlessTestPage()
        await page.start()
        let webView = try #require(page.webView)
        await withCheckedContinuation { done in webView.setHtml("<p>ab</p><pre><code>cd</code></pre>") { done.resume() } }
        await webView.selectBlockIndex(0)
        await webView.pasteLiteralText("List<String> ")
        await webView.selectBlockIndex(1)
        await webView.pasteLiteralText("if (a<b) {\n}")
        let html = try #require(await webView.getHtml())
        #expect(html.contains("List&lt;String&gt; "))
        #expect(html.contains("if (a&lt;b) {\n}"))
        #expect(html.components(separatedBy: "<pre>").count == 2)
    }

    @Test("A right-click report makes the app read the editor's selection again")
    func selectionAfterReport() async throws {
        let page = HeadlessTestPage()
        await page.start()
        let webView = try #require(page.webView)
        await withCheckedContinuation { done in webView.setHtml("<p>ab</p><pre><code>cd</code></pre>") { done.resume() } }
        delegate.receiveContextTargets(from: webView)
        MarkupEditor.selectionState.reset(from: SelectionState())
        // The selection moves without the editor telling the app, then the click is reported.
        await webView.selectBlockIndex(1)
        _ = try await webView.callAsyncJavaScript(
            "window.webkit.messageHandlers.contextTarget.postMessage(JSON.stringify({area:'document',link:null,image:false,table:false,suggestion:false,selection:false}))",
            contentWorld: .page)
        for _ in 0..<100 where MarkupEditor.selectionState.style != .PRE { try await Task.sleep(for: .milliseconds(20)) }
        #expect(MarkupEditor.selectionState.style == .PRE)
    }

    @Test("File > Export is disabled only while the source view is showing")
    func exportInSourceView() throws {
        let file = try #require(delegate.buildMenu().items.compactMap(\.submenu).first { $0.title == "File" })
        let export = try #require(file.items.first { $0.title == "Export" })
        for sourceShowing in [false, true, false] {
            delegate.suggestionsState = { (enabled: false, sourceShowing: sourceShowing, pending: 0, selected: false) }
            delegate.menuNeedsUpdate(file)
            file.update()
            #expect(export.isEnabled != sourceShowing)
            #expect((export.submenu == nil) == sourceShowing)
        }
    }

    @Test("Menu bar commands that act on the document view are disabled in the source view", arguments: [true, false])
    func editorCommands(sourceShowing: Bool) {
        delegate.suggestionsState = { (enabled: false, sourceShowing: sourceShowing, pending: 0, selected: false) }
        MarkupEditor.selectionState.disabledCommands = []
        func items(in menu: NSMenu) -> [NSMenuItem] {
            menu.items.flatMap { [$0] + ($0.submenu.map(items(in:)) ?? []) }
        }
        let commands = items(in: delegate.buildMenu()).filter {
            ["MU.openImageDialog()", "MU.insertHRule()", "MU.toggleSearch()", "MU.insertTable(1, 1)", "MU.deleteTableArea(\"ROW\")"]
                .contains($0.representedObject as? String)
        }
        #expect(commands.count == 5)
        #expect(commands.allSatisfy { delegate.validateMenuItem($0) != sourceShowing })
    }

    @Test("The Edit menu offers Paste and Match Style")
    func editMenu() throws {
        let edit = try #require(delegate.buildMenu().items.compactMap(\.submenu).first { $0.title == "Edit" })
        let item = try #require(edit.items.first { $0.title == "Paste and Match Style" })
        #expect(item.keyEquivalent == "v")
        #expect(item.keyEquivalentModifierMask == [.command, .option, .shift])
    }
}
