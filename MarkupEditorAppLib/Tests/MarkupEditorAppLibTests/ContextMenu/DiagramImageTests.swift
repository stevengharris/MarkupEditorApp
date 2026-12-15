import Foundation
import Testing
@testable import MarkupEditorAppLib

@Suite
struct DiagramImageTests {

    @Test("A reply holds the decoded PNG bytes")
    func png() {
        let bytes = Data([0x89, 0x50, 0x4E, 0x47])
        #expect(DiagramImage.pngData(script: ["png": bytes.base64EncodedString()]) == bytes)
    }

    @Test("A reply with no usable image is nil", arguments: [
        ["png": ""], ["png": "not base64!"], ["svg": "<svg/>"],
    ] as [[String: String]])
    func unusable(reply: [String: String]) {
        #expect(DiagramImage.pngData(script: reply) == nil)
    }

    @Test("Anything but a dictionary is nil")
    func notADictionary() {
        #expect(DiagramImage.pngData(script: nil) == nil)
        #expect(DiagramImage.pngData(script: "x") == nil)
    }

    @Test("A report that names a diagram language decodes it, and one that does not leaves it nil")
    func targetDiagram() throws {
        let named = #"{"area":"rendered","link":null,"image":false,"table":false,"suggestion":false,"selection":true,"diagram":"math"}"#
        #expect(try JSONDecoder().decode(ContextTarget.self, from: Data(named.utf8)).diagram == "math")
        let plain = #"{"area":"document","link":null,"image":false,"table":false,"suggestion":false,"selection":false,"diagram":null}"#
        #expect(try JSONDecoder().decode(ContextTarget.self, from: Data(plain.utf8)).diagram == nil)
    }
}
