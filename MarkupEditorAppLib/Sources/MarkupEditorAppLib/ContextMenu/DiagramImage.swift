import Foundation

/// A code block rendered as an image by its codeview plugin.
public enum DiagramImage {
    /// The PNG bytes in the editor script's reply, `{ png }` with the PNG as base64, or nil if it holds none.
    public static func pngData(script: Any?) -> Data? {
        guard let reply = script as? [String: Any],
              let encoded = reply["png"] as? String,
              let data = Data(base64Encoded: encoded), !data.isEmpty else { return nil }
        return data
    }
}
