import Foundation
public import WebKit

/// Holds the editor script's report of a right-click until the context menu for that click is built.
/// The report is sent before the menu opens.
public final class ContextTargetReceiver: NSObject, WKScriptMessageHandler {
    /// The message handler name the editor script posts to.
    public static let name = "contextTarget"
    /// How old a report can be and still belong to the menu being opened.
    private static let lifetime: TimeInterval = 1

    private var latest: (target: ContextTarget, date: Date)?
    private var onReport: () -> Void = {}

    /// Receive reports from the pages that use `controller`. Safe to call again.
    /// - Parameter onReport: Called for each report. The editor can change the selection before sending one
    ///   without saying so otherwise.
    public func attach(to controller: WKUserContentController, onReport: @escaping () -> Void = {}) {
        self.onReport = onReport
        controller.removeScriptMessageHandler(forName: Self.name)
        controller.add(self, name: Self.name)
    }

    public func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? String else { return }
        record(body)
    }

    func record(_ body: String, at date: Date = Date()) {
        let target = try? JSONDecoder().decode(ContextTarget.self, from: Data(body.utf8))
        latest = target.map { ($0, date) }
        if target != nil { onReport() }
    }

    /// The report for the menu being opened, or nil if none arrived. Each report is returned once.
    public func take(at date: Date = Date()) -> ContextTarget? {
        defer { latest = nil }
        guard let latest, date.timeIntervalSince(latest.date) <= Self.lifetime else { return nil }
        return latest.target
    }
}
