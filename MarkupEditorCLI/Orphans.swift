//
//  Orphans.swift
//  MarkupEditorApp
//

import Foundation
import ArgumentParser
import MarkupEditorAppLib

/// `markup orphans`: list, or move to the Trash, the images beside a Markdown file that no Markdown file in
/// its folder references.
struct Orphans: ParsableCommand {

    static let configuration = CommandConfiguration(
        commandName: "orphans",
        abstract: "List or delete images that no Markdown file in a folder references.",
        discussion: """
            Looks at the folder containing the file, not its subfolders, and prints the path of each image \
            that none of the Markdown files there references, one per line. Nothing is printed when there \
            are none. With --delete, the images named after the file, or on standard input one per line, \
            are moved to the Trash. A named file that is not such an image is left alone. If any Markdown \
            file cannot be converted, the command fails and lists or deletes nothing.
            """)

    @Flag(name: .long, help: "Move the named images to the Trash.")
    var delete = false

    @Option(name: .long, help: "Path of the MarkupEditor app to convert with. Defaults to the app this CLI is part of.")
    var app: String?

    @Argument(help: "A Markdown file in the folder to check.")
    var filename: String

    @Argument(help: "With --delete, the images to move to the Trash.")
    var images: [String] = []

    func run() throws {
        let file = URL(fileURLWithPath: filename)
        guard ["md", "markdown"].contains(file.pathExtension.lowercased()), FileManager.default.fileExists(atPath: file.path) else {
            throw ValidationError("\(filename) is not a Markdown file that exists")
        }
        guard delete || images.isEmpty else {
            throw ValidationError("Naming images needs --delete")
        }
        // Read before converting, so an empty choice costs nothing.
        var named = images
        if delete, named.isEmpty, isatty(STDIN_FILENO) == 0 {
            let input = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self)
            named = input.split(whereSeparator: \.isNewline).map(String.init)
        }
        if delete, named.isEmpty {
            FileHandle.standardError.write(Data("No images named, so nothing was deleted. Name them after the file or pipe them in.\n".utf8))
            return
        }

        let folder = file.deletingLastPathComponent()
        let converter = try HeadlessConverter(appPath: app)
        let references = try OrphanedImages.markdownFiles(in: folder).flatMap {
            try converter.html(fromMarkdown: Data(contentsOf: $0)).srcs
        }
        let orphans = try OrphanedImages.orphans(in: folder, references: references)
        guard delete else {
            for orphan in orphans { print(orphan.path) }
            return
        }
        let choice = OrphanedImages.approved(named, among: orphans)
        if choice.skipped > 0 {
            FileHandle.standardError.write(Data("Warning: \(choice.skipped) named file(s) left alone: not an unreferenced image in \(folder.path)\n".utf8))
        }
        for orphan in choice.files {
            try FileManager.default.trashItem(at: orphan, resultingItemURL: nil)
        }
        print("Moved \(choice.files.count) image(s) to the Trash.")
    }
}
