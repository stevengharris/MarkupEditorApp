//
//  OrphanedImages.swift
//  MarkupEditorAppLib
//

import Foundation
import UniformTypeIdentifiers

/// Finds the image files in a folder that none of its Markdown files references. Only the folder itself is
/// searched, not its subfolders.
public enum OrphanedImages {

    private static let markdownExtensions: Set<String> = ["md", "markdown"]

    public static func markdownFiles(in folder: URL) throws -> [URL] {
        try files(in: folder).filter { markdownExtensions.contains($0.pathExtension.lowercased()) }
    }

    /// The images in `folder` that no source in `references`, taken relative to `folder`, names. Matching
    /// ignores case and accepts a source either percent-encoded or as written, so an unclear reference
    /// keeps its image.
    public static func orphans(in folder: URL, references: [String]) throws -> [URL] {
        var referenced = Set<String>()
        for source in references {
            let decoded = source.removingPercentEncoding ?? source
            let trimmed = decoded.prefix { $0 != "?" && $0 != "#" }
            for candidate in [source, decoded, String(trimmed)] where !candidate.isEmpty {
                referenced.insert(key(folder.appendingPathComponent(candidate)))
            }
        }
        return try files(in: folder).filter {
            UTType(filenameExtension: $0.pathExtension)?.conforms(to: .image) == true && !referenced.contains(key($0))
        }
    }

    /// The members of `orphans` among the paths in `named`, and how many of `named` are not orphans.
    public static func approved(_ named: [String], among orphans: [URL]) -> (files: [URL], skipped: Int) {
        let keys = Set(named.map { key(URL(fileURLWithPath: $0)) })
        let files = orphans.filter { keys.contains(key($0)) }
        return (files, keys.count - files.count)
    }

    private static func key(_ url: URL) -> String {
        url.resolvingSymlinksInPath().standardizedFileURL.path(percentEncoded: false).lowercased()
    }

    /// Everything in `folder` that is not a folder, hidden files excepted, in name order.
    private static func files(in folder: URL) throws -> [URL] {
        try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.isDirectoryKey], options: .skipsHiddenFiles)
            .filter { try $0.resourceValues(forKeys: [.isDirectoryKey]).isDirectory != true }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }
}
