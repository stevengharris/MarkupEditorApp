//
//  LocalImageCache.swift
//  MarkupEditorApp
//

import Foundation
import MarkupEditor
import MarkupEditorAppLib

/// Puts the relative images a document references into the editor's folder, which is where the web view
/// loads relative sources from.
enum LocalImageCache {

    /// Copies each relative image in `srcs` from beside `document` into the folder of `webView`. Asks for
    /// the document's folder when the app has no stored access to it. Does nothing for remote sources, an
    /// untitled document, or when the prompt is cancelled.
    static func cache(_ srcs: [String], for document: MarkupDocument, in webView: MarkupWKWebView?) throws {
        let local = srcs.filter(document.isLocalRelativeSrc)
        guard !local.isEmpty, let url = document.url, let cacheUrl = webView?.baseUrl else { return }
        guard let scopedParent = FolderAccess.folder(
            of: url, for: document, message: "Grant read access to the document's folder to display the image.") else { return }
        let accessing = scopedParent.startAccessingSecurityScopedResource()
        defer { if accessing { scopedParent.stopAccessingSecurityScopedResource() } }
        try document.copyImageAssets(srcs: local, from: scopedParent, to: cacheUrl, skipMissing: true, replaceExisting: true)
    }
}
