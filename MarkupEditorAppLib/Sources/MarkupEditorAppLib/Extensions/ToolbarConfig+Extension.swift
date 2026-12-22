//
//  ToolbarConfig+Extension.swift
//  MarkupEditorAppLib
//

import MarkupEditor

extension ToolbarConfig {

    /// This config with the table menu's Header and Border items off. A Markdown table always has its header row and
    /// has no borders, and a stored config can still have either on from before they were removed from Settings.
    public func forMarkdownTables() -> ToolbarConfig {
        var config = self
        config.menus["tableHeader"] = false
        config.menus["tableBorder"] = false
        return config
    }
}
