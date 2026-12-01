import AppKit
import Testing
@testable import MarkupEditorAppLib

@MainActor
@Suite
struct ContextMenuLayoutTests {

    private func item(_ title: String, identifier: String? = nil) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        if let identifier { item.identifier = NSUserInterfaceItemIdentifier(identifier) }
        return item
    }

    private func menu(_ items: [NSMenuItem]) -> NSMenu {
        let menu = NSMenu()
        items.forEach { menu.addItem($0) }
        return menu
    }

    private func titles(_ menu: NSMenu) -> [String] {
        menu.items.map { $0.isSeparatorItem ? "-" : $0.title }
    }

    /// The menu WebKit offers for linked text in an editable page.
    private func webKitMenu() -> NSMenu {
        menu([
            item("Open Link", identifier: "WKMenuItemIdentifierOpenLink"),
            item("Open Link in New Window", identifier: "WKMenuItemIdentifierOpenLinkInNewWindow"),
            item("Download Linked File", identifier: "WKMenuItemIdentifierDownloadLinkedFile"),
            item("Copy Link", identifier: "WKMenuItemIdentifierCopyLink"),
            .separator(),
            item("Cut", identifier: "forwardContextMenuAction:"),
            item("Copy", identifier: "WKMenuItemIdentifierCopy"),
            item("Paste", identifier: "WKMenuItemIdentifierPaste"),
            .separator(),
            item("Spelling and Grammar", identifier: "WKMenuItemIdentifierSpellingMenu"),
            item("Font"),
            item("Speech", identifier: "WKMenuItemIdentifierSpeechMenu"),
            item("Paragraph Direction"),
            item("Selection Direction"),
            .separator(),
            item("Share…", identifier: "WKMenuItemIdentifierShareMenu"),
        ])
    }

    @Test("The sections come first, then the WebKit items that are kept")
    func layout() {
        let menu = webKitMenu()
        ContextMenuLayout.apply(to: menu, sections: [[item("Cut"), item("Paste")], [item("Bold")]], includesInspector: false)
        #expect(titles(menu) == ["Cut", "Paste", "-", "Bold", "-", "Spelling and Grammar", "Speech", "-", "Share…"])
    }

    @Test("Empty sections add no separators")
    func emptySections() {
        let menu = menu([item("Speech", identifier: "WKMenuItemIdentifierSpeechMenu")])
        ContextMenuLayout.apply(to: menu, sections: [[], [item("Bold")], []], includesInspector: false)
        #expect(titles(menu) == ["Bold", "-", "Speech"])
    }

    @Test("Only Cut is removed among the items that share its identifier")
    func sharedIdentifier() {
        let menu = menu([
            item("spelling guess", identifier: "forwardContextMenuAction:"),
            item("Cut", identifier: "forwardContextMenuAction:"),
        ])
        ContextMenuLayout.apply(to: menu, sections: [], includesInspector: false)
        #expect(titles(menu) == ["spelling guess"])
    }

    @Test("Image and page commands from WebKit are removed")
    func browserCommands() {
        let menu = menu([
            item("Open Image in New Window", identifier: "WKMenuItemIdentifierOpenImageInNewWindow"),
            item("Download Image", identifier: "WKMenuItemIdentifierDownloadImage"),
            item("Copy Image", identifier: "WKMenuItemIdentifierCopyImage"),
            item("Copy Subject", identifier: "WKMenuItemIdentifierCopySubject"),
            item("Reload", identifier: "WKMenuItemIdentifierReload"),
        ])
        ContextMenuLayout.apply(to: menu, sections: [], includesInspector: false)
        #expect(titles(menu) == ["Copy Subject"])
    }

    private func inspectable() -> [NSMenuItem] {
        [item("Cut", identifier: "forwardContextMenuAction:"), item("Paste", identifier: "WKMenuItemIdentifierPaste"),
         .separator(), item("Inspect Element", identifier: "WKMenuItemIdentifierInspectElement")]
    }

    @Test("A text field keeps the menu WebKit made", arguments: [true, false])
    func restrict(includesInspector: Bool) {
        let menu = menu(inspectable())
        ContextMenuLayout.restrictInspector(in: menu, includesInspector: includesInspector)
        #expect(titles(menu) == (includesInspector ? ["Cut", "Paste", "-", "Inspect Element"] : ["Cut", "Paste"]))
    }

    @Test("Clearing leaves only Inspect Element, when asked for", arguments: [true, false])
    func clear(includesInspector: Bool) {
        let menu = menu(inspectable())
        ContextMenuLayout.clear(menu, includesInspector: includesInspector)
        #expect(titles(menu) == (includesInspector ? ["Inspect Element"] : []))
    }

    @Test("Inspect Element is kept only when asked for", arguments: [true, false])
    func inspector(includes: Bool) {
        let menu = menu([item("Inspect Element", identifier: "WKMenuItemIdentifierInspectElement")])
        ContextMenuLayout.apply(to: menu, sections: [], includesInspector: includes)
        #expect(titles(menu) == (includes ? ["Inspect Element"] : []))
    }
}
