//
//  StyledPageTests.swift
//  MarkupEditorAppLibTests
//

import Testing
@testable import MarkupEditorAppLib

@Suite struct StyledPageTests {

    @Test func wrapsTheBodyWithTheCssAndTitle() {
        let page = StyledPage.make(body: "<p>Hi</p>", css: "p { a: b; }", title: "My Doc")
        #expect(page.hasPrefix("<!DOCTYPE html>"))
        #expect(page.contains("<title>My Doc</title>"))
        #expect(page.contains("p { a: b; }"))
        #expect(page.contains("<p>Hi</p>"))
    }

    @Test func escapesTheTitle() {
        #expect(StyledPage.make(body: "", css: "", title: "a <b> & c").contains("<title>a &lt;b&gt; &amp; c</title>"))
    }

    @Test func collapsesWhitespaceAfterTheEditorsStylesheets() throws {
        let page = StyledPage.make(body: "<p>Hi</p>", css: ".ProseMirror { white-space: break-spaces; }", title: "t")
        let editorRule = try #require(page.range(of: "break-spaces"))
        let pageRule = try #require(page.range(of: ".ProseMirror { white-space: normal; }"))
        #expect(editorRule.lowerBound < pageRule.lowerBound)
    }

    @Test func inlineCodeIsInlineWherever() {
        #expect(StyledPage.make(body: "", css: "", title: "t").contains(".ProseMirror :not(pre) > code { display: inline; }"))
    }

    @Test func isNotEditable() {
        #expect(!StyledPage.make(body: "<p>Hi</p>", css: "", title: "t").contains("contenteditable"))
    }
}
