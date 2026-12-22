//
//  StyledPage.swift
//  MarkupEditorAppLib
//

import Foundation

/// A complete HTML page that shows a document body the way the editor does, for a browser.
public enum StyledPage {

    /// `body` inside a page with `css` embedded. The wrapper carries the classes the editor's stylesheets
    /// select on and the export class that hides editor chrome; nothing in it is editable. The editor preserves
    /// every space so it can be typed into; a page collapses the newlines between blocks instead of showing them. The editor's rule that makes `code`
    /// a block is undone for inline code only inside a paragraph or heading, which a tight list item lacks.
    public static func make(body: String, css: String, title: String) -> String {
        """
        <!DOCTYPE html>
        <html>
        <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>\(escaped(title))</title>
        <style>
        \(css)
        .ProseMirror { white-space: normal; }
        .ProseMirror :not(pre) > code { display: inline; }
        </style>
        </head>
        <body>
        <div id="editor" class="Markup-exporting">
        <div class="ProseMirror">
        \(body)
        </div>
        </div>
        </body>
        </html>

        """
    }

    private static func escaped(_ text: String) -> String {
        text.replacingOccurrences(of: "&", with: "&amp;")
            .replacingOccurrences(of: "<", with: "&lt;")
            .replacingOccurrences(of: ">", with: "&gt;")
    }
}
