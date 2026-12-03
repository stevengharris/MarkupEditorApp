//
//  DropRouteTests.swift
//  MarkupEditorAppTests
//

import Testing
import Foundation
@testable import MarkupEditorApp

@MainActor
struct DropRouteTests {

    private func route(_ name: String) -> DropRoute {
        DropRoute.for(URL(fileURLWithPath: "/tmp/\(name)"))
    }

    @Test func markdownAndHtmlAreDocuments() {
        #expect(route("a.md") == .document)
        #expect(route("a.html") == .document)
    }

    @Test func imagesAreImages() {
        #expect(route("a.png") == .image)
        #expect(route("a.jpg") == .image)
        #expect(route("a.gif") == .image)
    }

    @Test func otherFilesAndFoldersAreUnsupported() {
        #expect(route("a.pdf") == .unsupported)
        #expect(route("a.txt") == .unsupported)
        #expect(route("folder") == .unsupported)
    }
}
