//
//  LinkAddress.swift
//  MarkupEditorAppLib
//

import Foundation

/// Classifies an address typed into the link dialog.
public enum LinkAddress {

    /// Characters that are invalid in a filename on some platform or that break a Markdown link or URL.
    /// A colon is among them, which also rules out every address with a scheme.
    private static let forbidden = CharacterSet(charactersIn: "<>:\"\\|?*[](){}^`")

    /// True when `text` is a relative reference such as `../page.md#heading`: not empty, no forbidden
    /// character, no control character, no whitespace other than spaces between characters, no `%` that
    /// does not start a two-digit escape, and not a network-path reference (`//host/path`).
    public static func isRelativePath(_ text: String) -> Bool {
        guard !text.isEmpty, !text.hasPrefix("//"), !text.hasPrefix(" "), !text.hasSuffix(" ") else { return false }
        let rejected = text.unicodeScalars.contains {
            forbidden.contains($0) || $0.properties.generalCategory == .control || ($0.properties.isWhitespace && $0 != " ")
        }
        guard !rejected else { return false }
        return text.range(of: "%(?![0-9A-Fa-f]{2})", options: .regularExpression) == nil
    }

    /// `text` with each space and each non-ASCII character written as percent escapes of its UTF-8 bytes.
    /// Text that is already escaped is unchanged.
    public static func encoded(_ text: String) -> String {
        text.unicodeScalars.map { scalar in
            guard scalar == " " || !scalar.isASCII else { return String(scalar) }
            return String(scalar).utf8.map { String(format: "%%%02X", $0) }.joined()
        }.joined()
    }
}
