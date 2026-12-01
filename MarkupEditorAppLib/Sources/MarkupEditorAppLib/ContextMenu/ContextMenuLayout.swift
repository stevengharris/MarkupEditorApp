import AppKit

/// Turns the context menu WebKit offers into the editor's.
public enum ContextMenuLayout {

    /// WebKit items for browsing, and those the app's own commands replace.
    private static let removedIdentifiers: Set<String> = Set([
        "OpenLink", "OpenLinkInNewWindow", "DownloadLinkedFile", "CopyLink",
        "OpenImageInNewWindow", "DownloadImage", "CopyImage",
        "OpenMediaInNewWindow", "DownloadMedia", "OpenFrameInNewWindow",
        "GoBack", "GoForward", "Reload", "Copy", "Paste",
    ].map { "WKMenuItemIdentifier\($0)" })
    /// The identifier WebKit gives Cut, which other items share.
    private static let forwardedIdentifier = "forwardContextMenuAction:"
    /// Submenus with no identifier whose formatting a Markdown document cannot keep.
    private static let removedTitles: Set<String> = ["Font", "Paragraph Direction", "Selection Direction"]
    private static let inspectorIdentifier = "WKMenuItemIdentifierInspectElement"

    /// Remove the unwanted WebKit items from `menu`, then put `sections`, separated, above what remains.
    public static func apply(to menu: NSMenu, sections: [[NSMenuItem]], includesInspector: Bool) {
        let kept = menu.items.filter { item in
            guard let identifier = item.identifier?.rawValue else { return !removedTitles.contains(item.title) }
            if identifier == inspectorIdentifier { return includesInspector }
            if identifier == forwardedIdentifier && item.title == "Cut" { return false }
            return !removedIdentifiers.contains(identifier) && !removedTitles.contains(item.title)
        }
        menu.removeAllItems()
        for section in sections + [kept] {
            // A separator goes before a section only when something precedes it.
            var needsSeparator = menu.numberOfItems > 0
            for item in section {
                if item.isSeparatorItem {
                    needsSeparator = menu.numberOfItems > 0
                    continue
                }
                if needsSeparator { menu.addItem(.separator()) }
                needsSeparator = false
                menu.addItem(item)
            }
        }
    }
}
