import Foundation
import Testing
import WebKit
@testable import MarkupEditorAppLib

@MainActor
@Suite
struct ContextTargetReceiverTests {

    private let message = #"{"area":"document","link":"https://example.com","image":false,"table":true,"suggestion":false,"selection":true}"#
    private let target = ContextTarget(area: .document, link: "https://example.com", image: false, table: true, suggestion: false, selection: true)
    private let now = Date(timeIntervalSinceReferenceDate: 1000)

    @Test("A report is handed over once")
    func takenOnce() {
        let receiver = ContextTargetReceiver()
        receiver.record(message, at: now)
        #expect(receiver.take(at: now) == target)
        #expect(receiver.take(at: now) == nil)
    }

    @Test("Each report is announced, so the editor's selection can be read again")
    func announced() {
        let receiver = ContextTargetReceiver()
        var count = 0
        receiver.attach(to: WKUserContentController()) { count += 1 }
        receiver.record(message, at: now)
        receiver.record("not json", at: now)
        #expect(count == 1)
    }

    @Test("A null link decodes as no link")
    func noLink() {
        let receiver = ContextTargetReceiver()
        receiver.record(#"{"area":"rendered","link":null,"image":true,"table":false,"suggestion":false,"selection":true}"#, at: now)
        let target = receiver.take(at: now)
        #expect(target?.link == nil)
        #expect(target?.area == .rendered)
    }

    @Test("A report says whether the selection is in a code block, and may leave it out")
    func codeBlock() {
        let receiver = ContextTargetReceiver()
        receiver.record(#"{"area":"document","link":null,"image":false,"table":false,"suggestion":false,"selection":false,"codeBlock":true}"#, at: now)
        #expect(receiver.take(at: now)?.codeBlock == true)
        receiver.record(message, at: now)
        #expect(receiver.take(at: now)?.codeBlock == false)
    }

    @Test("A report left from an earlier click is not used")
    func expired() {
        let receiver = ContextTargetReceiver()
        receiver.record(message, at: now)
        #expect(receiver.take(at: now.addingTimeInterval(2)) == nil)
    }

    @Test("A message that is not a report clears the previous one", arguments: ["{}", "not json"])
    func unreadable(body: String) {
        let receiver = ContextTargetReceiver()
        receiver.record(message, at: now)
        receiver.record(body, at: now)
        #expect(receiver.take(at: now) == nil)
    }
}
