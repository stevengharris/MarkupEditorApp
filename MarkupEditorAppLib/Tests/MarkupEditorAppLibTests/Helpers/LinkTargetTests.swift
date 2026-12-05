//
//  LinkTargetTests.swift
//  MarkupEditorAppLibTests
//

import Testing
import Foundation
@testable import MarkupEditorAppLib

struct LinkTargetTests {

    private let doc = URL(fileURLWithPath: "/h/docs/content/foo/foo.md")

    @Test(arguments: [
        ("../bar/bar.md", "/h/docs/content/bar/bar.md"),
        ("bar.md", "/h/docs/content/foo/bar.md"),
        ("./bar.md", "/h/docs/content/foo/bar.md"),
        ("../bar/bar.md#heading", "/h/docs/content/bar/bar.md"),
        ("my%20page.md", "/h/docs/content/foo/my page.md"),
        ("../../other/Page.MD", "/h/docs/other/Page.MD"),
        ("../foo/../bar/bar.md", "/h/docs/content/bar/bar.md"),
        ("caf%C3%A9.md", "/h/docs/content/foo/café.md"),
    ])
    func resolvesARelativeMarkdownLink(_ href: String, _ expected: String) {
        #expect(LinkTarget.resolve(href: href, from: doc)?.path == expected)
    }

    @Test(arguments: [
        "", "#top", "notes.txt", "../bar/bar", "../bar/bar.md?x=1", "https://example.com/a.md",
        "file:///tmp/a.md", "/abs/bar.md", "//host/bar.md", "a(b).md", "50%.md", "bar.html",
    ])
    func rejectsAnythingThatIsNotARelativeMarkdownPage(_ href: String) {
        #expect(LinkTarget.resolve(href: href, from: doc) == nil)
    }

    @Test func theCommonFolderOfSiblingFoldersIsTheirParent() {
        let target = URL(fileURLWithPath: "/h/docs/content/bar/bar.md")
        #expect(LinkTarget.commonFolder(of: doc, and: target).path == "/h/docs/content")
    }

    @Test func theCommonFolderOfTwoFilesInOneFolderIsThatFolder() {
        let target = URL(fileURLWithPath: "/h/docs/content/foo/other.md")
        #expect(LinkTarget.commonFolder(of: doc, and: target).path == "/h/docs/content/foo")
    }

    @Test func theCommonFolderOfAFileAndOneInAFolderBelowItIsTheFirstFilesFolder() {
        let target = URL(fileURLWithPath: "/h/docs/content/foo/sub/deep/x.md")
        #expect(LinkTarget.commonFolder(of: doc, and: target).path == "/h/docs/content/foo")
    }

    @Test func theCommonFolderOfTwoUnrelatedPlacesIsTheRoot() {
        let target = URL(fileURLWithPath: "/elsewhere/x.md")
        #expect(LinkTarget.commonFolder(of: doc, and: target).path == "/")
    }

    @Test func aFolderNameThatOnlySharesAPrefixIsNotCommon() {
        let target = URL(fileURLWithPath: "/h/docs/content2/x.md")
        #expect(LinkTarget.commonFolder(of: doc, and: target).path == "/h/docs")
    }
}
