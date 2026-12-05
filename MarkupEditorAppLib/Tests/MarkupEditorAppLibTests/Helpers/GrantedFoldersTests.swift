//
//  GrantedFoldersTests.swift
//  MarkupEditorAppLibTests
//

import Testing
import Foundation
@testable import MarkupEditorAppLib

struct GrantedFoldersTests {

    private func makeDefaults() -> UserDefaults {
        UserDefaults(suiteName: "GrantedFoldersTests-\(UUID().uuidString)") ?? .standard
    }

    private func makeFolder(_ name: String, in root: URL) throws -> URL {
        let folder = root.appendingPathComponent(name, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }

    private func withTemp<T>(_ body: (URL) throws -> T) throws -> T {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("granted-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }
        return try body(root)
    }

    @Test func aFileBelowAGrantedFolderIsCovered() throws {
        try withTemp { root in
            let content = try makeFolder("content", in: root)
            let grants = GrantedFolders(defaults: makeDefaults())
            grants.add(content)
            let covering = grants.covering(content.appendingPathComponent("bar/bar.md"))
            #expect(covering.map { PathContainment.components(of: $0) } == PathContainment.components(of: content))
        }
    }

    @Test func nothingIsCoveredBeforeAFolderIsGranted() throws {
        try withTemp { root in
            let grants = GrantedFolders(defaults: makeDefaults())
            #expect(grants.covering(root.appendingPathComponent("content/bar.md")) == nil)
        }
    }

    @Test func aFolderWithTheSamePrefixAndAParentAreNotCovered() throws {
        try withTemp { root in
            let content = try makeFolder("content", in: root)
            let grants = GrantedFolders(defaults: makeDefaults())
            grants.add(content)
            #expect(grants.covering(root.appendingPathComponent("content2/x.md")) == nil)
            #expect(grants.covering(root.appendingPathComponent("x.md")) == nil)
        }
    }

    @Test func aGrantSurvivesANewInstanceOverTheSameDefaults() throws {
        try withTemp { root in
            let content = try makeFolder("content", in: root)
            let defaults = makeDefaults()
            GrantedFolders(defaults: defaults).add(content)
            #expect(GrantedFolders(defaults: defaults).covering(content.appendingPathComponent("a.md")) != nil)
        }
    }

    @Test func eachOfTwoGrantsCoversItsOwnFolder() throws {
        try withTemp { root in
            let one = try makeFolder("one", in: root)
            let two = try makeFolder("two", in: root)
            let grants = GrantedFolders(defaults: makeDefaults())
            grants.add(one)
            grants.add(two)
            #expect(grants.covering(one.appendingPathComponent("a.md")) != nil)
            #expect(grants.covering(two.appendingPathComponent("b.md")) != nil)
            #expect(grants.covering(root.appendingPathComponent("three/c.md")) == nil)
        }
    }
}
