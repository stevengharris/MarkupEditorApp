//
//  ToolbarConfigTests.swift
//  MarkupEditorAppLibTests
//

import Testing
import MarkupEditor
@testable import MarkupEditorAppLib

struct ToolbarConfigTests {

    private func config(menus: [String: Bool]) -> ToolbarConfig {
        ToolbarConfig(
            visibility: [:], ordering: [:], menus: menus, insertBar: [:], formatBar: [:], styleMenu: [:],
            styleBar: [:], help: [:], augmentation: [:], icons: [:])
    }

    @Test func markdownTablesTurnOffTheHeaderAndBorderMenuItems() {
        let adjusted = config(menus: ["tableHeader": true, "tableBorder": true, "styleName": true]).forMarkdownTables()
        #expect(adjusted.menus["tableHeader"] == false)
        #expect(adjusted.menus["tableBorder"] == false)
        #expect(adjusted.menus["styleName"] == true, "other menu flags are left as they were")
    }

    @Test func theItemsAreOffEvenWhenTheConfigDoesNotMentionThem() {
        let adjusted = config(menus: [:]).forMarkdownTables()
        #expect(adjusted.menus["tableHeader"] == false)
        #expect(adjusted.menus["tableBorder"] == false)
    }
}
