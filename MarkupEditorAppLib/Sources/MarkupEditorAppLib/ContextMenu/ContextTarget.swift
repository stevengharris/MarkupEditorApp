/// What was right-clicked in the editor, as the editor script reports it.
public struct ContextTarget: Decodable, Equatable, Sendable {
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

    public init(link: String?, image: Bool, table: Bool, suggestion: Bool, selection: Bool) {
        self.link = link
        self.image = image
        self.table = table
        self.suggestion = suggestion
        self.selection = selection
    }
}
