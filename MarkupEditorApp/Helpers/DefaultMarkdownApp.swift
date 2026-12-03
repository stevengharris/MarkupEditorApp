//
//  DefaultMarkdownApp.swift
//  MarkupEditorApp
//

import AppKit
internal import UniformTypeIdentifiers

/// Whether this app is the one macOS opens Markdown files with, and the means to make it so, or to hand the files back.
enum DefaultMarkdownApp {

    private static let markdown = UTType("net.daringfireball.markdown")
    private static let previousKey = "previousMarkdownApp"
    private static let textEdit = "com.apple.TextEdit"

    private enum Failure: LocalizedError {
        case noApplication

        var errorDescription: String? { "No other app is available to open Markdown files." }
    }

    /// The bundle identifier of the app that opens Markdown files.
    private static var currentIdentifier: String? {
        guard let markdown,
              let url = NSWorkspace.shared.urlForApplication(toOpen: markdown) else { return nil }
        return Bundle(url: url)?.bundleIdentifier
    }

    /// Whether the app that opens Markdown files is this app. Another copy of it, such as a build in a different
    /// folder, counts, since it has the same bundle identifier.
    static var isDefault: Bool {
        currentIdentifier == Bundle.main.bundleIdentifier
    }

    /// Make this app the one that opens Markdown files, remembering the app it replaces. macOS asks the user to confirm,
    /// so check `isDefault` afterward rather than assume the change happened.
    static func makeDefault() async throws {
        guard let markdown else { return }
        if let current = currentIdentifier, current != Bundle.main.bundleIdentifier {
            UserDefaults.standard.set(current, forKey: previousKey)
        }
        try await NSWorkspace.shared.setDefaultApplication(at: Bundle.main.bundleURL, toOpen: markdown)
    }

    /// Give Markdown files back to the app this one replaced, or to TextEdit if there was none or it is gone.
    static func relinquish() async throws {
        guard let markdown else { return }
        let remembered = UserDefaults.standard.string(forKey: previousKey)
        let candidates = [remembered, textEdit].compactMap { $0 }.filter { $0 != Bundle.main.bundleIdentifier }
        guard let url = candidates.lazy.compactMap({ NSWorkspace.shared.urlForApplication(withBundleIdentifier: $0) }).first else {
            throw Failure.noApplication
        }
        try await NSWorkspace.shared.setDefaultApplication(at: url, toOpen: markdown)
    }
}
