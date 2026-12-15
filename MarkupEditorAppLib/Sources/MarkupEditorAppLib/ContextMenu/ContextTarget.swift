/// What was right-clicked in the editor, as the editor script reports it.
public struct ContextTarget: Decodable, Equatable, Sendable {
    /// The part of the editor that was clicked.
    public enum Area: String, Decodable, Sendable {
        /// The document, or the space around it.
        case document
        /// A text field, such as the search field or a dialog input.
        case field
        /// The toolbar, the search bar, a dialog, or what covers the document behind one.
        case controls
        /// What a codeview shows in place of its source, such as a diagram. The block is now selected.
        case rendered
    }

    public let area: Area
    /// The address of the link clicked, as written in the document.
    public let link: String?
    /// An image was clicked, and is now selected.
    public let image: Bool
    /// The click was in a table cell.
    public let table: Bool
    /// A suggested edit was clicked, and is now selected.
    public let suggestion: Bool
    /// Something is selected.
    public let selection: Bool
    /// The selection starts in a code block, where text formatting does not apply.
    public let codeBlock: Bool
    /// The language of the code block that is selected or holds the caret, when a plugin can render it as an image.
    public let diagram: String?

    public init(from decoder: any Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        area = try values.decode(Area.self, forKey: .area)
        link = try values.decodeIfPresent(String.self, forKey: .link)
        image = try values.decode(Bool.self, forKey: .image)
        table = try values.decode(Bool.self, forKey: .table)
        suggestion = try values.decode(Bool.self, forKey: .suggestion)
        selection = try values.decode(Bool.self, forKey: .selection)
        codeBlock = try values.decodeIfPresent(Bool.self, forKey: .codeBlock) ?? false
        diagram = try values.decodeIfPresent(String.self, forKey: .diagram)
    }

    private enum CodingKeys: String, CodingKey {
        case area, link, image, table, suggestion, selection, codeBlock, diagram
    }

    public init(area: Area = .document, link: String?, image: Bool, table: Bool, suggestion: Bool, selection: Bool,
                codeBlock: Bool = false, diagram: String? = nil) {
        self.area = area
        self.link = link
        self.image = image
        self.table = table
        self.suggestion = suggestion
        self.selection = selection
        self.codeBlock = codeBlock
        self.diagram = diagram
    }
}
