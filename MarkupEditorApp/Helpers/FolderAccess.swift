//
//  FolderAccess.swift
//  MarkupEditorApp
//

import AppKit

/// The sandbox's access to the folder holding a file, stored as a bookmark once the user grants it.
enum FolderAccess {

    /// The security-scoped folder of `fileURL`, asking the user with `message` when the app has no stored
    /// access to it. Nil when the prompt is cancelled.
    static func folder(of fileURL: URL, for document: MarkupDocument, message: String) -> URL? {
        if document.resolveParentDirBookmark(for: fileURL) == nil {
            let dirPanel = NSOpenPanel()
            dirPanel.canChooseFiles = false
            dirPanel.canChooseDirectories = true
            dirPanel.directoryURL = fileURL.deletingLastPathComponent()
            dirPanel.prompt = "Grant Access"
            dirPanel.message = message
            guard dirPanel.runModal() == .OK, let dirURL = dirPanel.url else { return nil }
            document.storeParentDirBookmark(for: fileURL, using: dirURL)
        }
        return document.resolveParentDirBookmark(for: fileURL)
    }
}
