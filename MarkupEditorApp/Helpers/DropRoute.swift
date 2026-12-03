//
//  DropRoute.swift
//  MarkupEditorApp
//

import Foundation
internal import UniformTypeIdentifiers
import MarkupEditor

/// What the app does with a file dropped on the editor.
enum DropRoute: Equatable {
    case document
    case image
    case unsupported

    static func `for`(_ url: URL) -> DropRoute {
        if DocumentType.for(url: url) != nil { return .document }
        guard let type = UTType(filenameExtension: url.pathExtension) else { return .unsupported }
        return MarkupEditor.supportedImageTypes.contains { type.conforms(to: $0) } ? .image : .unsupported
    }
}
