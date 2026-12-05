//
//  LinkAddressTests.swift
//  MarkupEditorAppLibTests
//

import Testing
@testable import MarkupEditorAppLib

struct LinkAddressTests {

    @Test(arguments: [
        "b.md", "./b.md", "../other/o.md", "../link-demo/../getting-started/welcome.md",
        "same-section.md#target-heading", "../link-demo/one.md#target-heading",
        "../link-demo/my%20page.md", "#heading", "/guide/b.md", "my page.md", "../other/my page.md",
        "café.md", "../guide/日本語.md", "a_b-c.d.md", "100%25.md",
    ])
    func acceptsARelativePath(_ text: String) {
        #expect(LinkAddress.isRelativePath(text))
    }

    @Test(arguments: ["", " ", " b.md", "b.md ", "b.md\n", "a\tb.md", "a\nb.md", "a\u{7}b.md", "a\u{0}b.md"])
    func rejectsEmptyOrAnyWhitespaceButAnInnerSpace(_ text: String) {
        #expect(!LinkAddress.isRelativePath(text))
    }

    @Test(arguments: [
        "https://example.com", "mailto:a@b.com", "file:///tmp/a.md", "file:b.md", "file://../other/o.md",
        "javascript:alert(1)", "C:\\docs\\a.md", "../a:b.md",
    ])
    func rejectsAColon(_ text: String) {
        #expect(!LinkAddress.isRelativePath(text))
    }

    @Test(arguments: Array("<>\"\\|?*[](){}^`").map { "a\($0)b.md" })
    func rejectsACharacterThatBreaksAFilenameOrALink(_ text: String) {
        #expect(!LinkAddress.isRelativePath(text))
    }

    @Test(arguments: ["50% done.md", "a%2.md", "a%.md", "a%zz.md", "%"])
    func rejectsAMalformedEscape(_ text: String) {
        #expect(!LinkAddress.isRelativePath(text))
    }

    @Test func rejectsANetworkPathReference() {
        #expect(!LinkAddress.isRelativePath("//example.com/a.md"))
    }

    @Test(arguments: [
        ("my page.md", "my%20page.md"), ("../other/my page.md#a b", "../other/my%20page.md#a%20b"),
        ("my%20page.md", "my%20page.md"), ("../other/o.md", "../other/o.md"), ("a  b.md", "a%20%20b.md"),
        ("café.md", "caf%C3%A9.md"), ("日本.md", "%E6%97%A5%E6%9C%AC.md"),
    ])
    func encodesSpacesAndNonASCIIAndNothingElse(_ text: String, _ expected: String) {
        #expect(LinkAddress.encoded(text) == expected)
    }
}
