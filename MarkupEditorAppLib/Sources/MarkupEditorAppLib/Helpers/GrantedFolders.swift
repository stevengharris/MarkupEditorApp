//
//  GrantedFolders.swift
//  MarkupEditorAppLib
//

import Foundation

/// Folders the user has allowed the sandboxed app to read, kept as security-scoped bookmarks.
public struct GrantedFolders {

    private static let key = "grantedFolderBookmarks"
    private let defaults: UserDefaults

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    /// Remembers `folder`. Does nothing if a bookmark cannot be made for it.
    public func add(_ folder: URL) {
        guard let data = try? folder.bookmarkData(options: .withSecurityScope, includingResourceValuesForKeys: nil, relativeTo: nil) else { return }
        var stored = bookmarks
        stored[folder.standardizedFileURL.path(percentEncoded: false)] = data
        defaults.set(stored, forKey: Self.key)
    }

    /// The scoped URL of a granted folder that holds `file`, ready for `startAccessingSecurityScopedResource()`,
    /// or nil when no granted folder does.
    public func covering(_ file: URL) -> URL? {
        for (path, data) in bookmarks where PathContainment.isInside(file, of: URL(fileURLWithPath: path, isDirectory: true)) {
            var isStale = false
            if let url = try? URL(resolvingBookmarkData: data, options: .withSecurityScope, relativeTo: nil, bookmarkDataIsStale: &isStale) {
                return url
            }
        }
        return nil
    }

    private var bookmarks: [String: Data] {
        defaults.dictionary(forKey: Self.key) as? [String: Data] ?? [:]
    }
}
