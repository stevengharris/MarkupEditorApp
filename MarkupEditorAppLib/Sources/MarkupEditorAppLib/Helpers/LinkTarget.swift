//
//  LinkTarget.swift
//  MarkupEditorAppLib
//

import Foundation

/// Turns the address of a relative link to another Markdown page into the file it names.
public enum LinkTarget {

    /// The file `href` names, resolved against the folder of `documentURL`, or nil when `href` is not a
    /// relative `.md` link. A fragment is dropped and percent escapes are decoded.
    public static func resolve(href: String, from documentURL: URL) -> URL? {
        let path = href.firstIndex(of: "#").map { String(href[..<$0]) } ?? href
        guard !path.isEmpty, !path.hasPrefix("/"), LinkAddress.isRelativePath(path),
              path.lowercased().hasSuffix(".md"), let decoded = path.removingPercentEncoding else { return nil }
        return documentURL.deletingLastPathComponent().appendingPathComponent(decoded).standardizedFileURL
    }

    /// The deepest folder that holds both files.
    public static func commonFolder(of first: URL, and second: URL) -> URL {
        let a = PathContainment.components(of: first.deletingLastPathComponent())
        let b = PathContainment.components(of: second.deletingLastPathComponent())
        var shared: [String] = []
        for (x, y) in zip(a, b) {
            guard x == y else { break }
            shared.append(x)
        }
        return URL(fileURLWithPath: "/" + shared.joined(separator: "/"), isDirectory: true)
    }
}
