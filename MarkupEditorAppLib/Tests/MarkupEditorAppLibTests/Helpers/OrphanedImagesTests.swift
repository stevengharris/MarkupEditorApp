//
//  OrphanedImagesTests.swift
//  MarkupEditorAppLibTests
//

import Foundation
import Testing
@testable import MarkupEditorAppLib

@Suite struct OrphanedImagesTests {

    private let folder: URL

    init() throws {
        folder = FileManager.default.temporaryDirectory.appendingPathComponent("orphans-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    private func write(_ names: String...) throws {
        for name in names {
            try Data("x".utf8).write(to: folder.appendingPathComponent(name))
        }
    }

    private func orphanNames(_ references: [String]) throws -> [String] {
        try OrphanedImages.orphans(in: folder, references: references).map(\.lastPathComponent)
    }

    @Test func listsOnlyUnreferencedImages() throws {
        try write("used.png", "lost.jpg", "lost.PNG", "notes.txt", "page.md")
        #expect(try orphanNames(["used.png"]) == ["lost.PNG", "lost.jpg"])
    }

    @Test(arguments: ["./my image.png", "my%20image.png", "my image.png#part", "MY IMAGE.png"])
    func matchesTheSameFileWrittenAnotherWay(_ reference: String) throws {
        try write("my image.png")
        #expect(try orphanNames([reference]) == [])
    }

    @Test func matchesANameThatContainsAHash() throws {
        try write("a#1.png")
        #expect(try orphanNames(["a#1.png"]) == [])
    }

    @Test func ignoresSubfolders() throws {
        let sub = folder.appendingPathComponent("sub.png")
        try FileManager.default.createDirectory(at: sub, withIntermediateDirectories: true)
        try Data("x".utf8).write(to: sub.appendingPathComponent("deep.png"))
        #expect(try orphanNames([]) == [])
    }

    @Test func findsTheMarkdownFilesBesideAPage() throws {
        try write("b.md", "a.MD", "c.markdown", "d.txt")
        #expect(try OrphanedImages.markdownFiles(in: folder).map(\.lastPathComponent) == ["a.MD", "b.md", "c.markdown"])
    }

    @Test func approvesOnlyFilesThatAreStillOrphans() throws {
        try write("lost.png", "used.png")
        let orphans = try OrphanedImages.orphans(in: folder, references: ["used.png"])
        let named = [folder.appendingPathComponent("lost.png").path, folder.appendingPathComponent("used.png").path, "/etc/hosts"]
        let choice = OrphanedImages.approved(named, among: orphans)
        #expect(choice.files.map(\.lastPathComponent) == ["lost.png"])
        #expect(choice.skipped == 2)
    }
}
