//
//  UpdateNotice.swift
//  MarkupEditorAppLib
//

import Foundation

/// Decides when to tell someone who has just updated that in-app updates need a subscription.
public enum UpdateNotice {

    /// Whether this launch is the first one of a new build, so a notice may be wanted.
    /// - Parameters:
    ///   - storedBuild: The build recorded by the previous launch, if any.
    ///   - runningBuild: The build now running.
    ///   - welcomeFinished: Whether the Welcome was ever finished. A first install has not.
    ///   - variant: Only an official release asks; a Beta or a build from source never does.
    public static func isDue(storedBuild: String?, runningBuild: String, welcomeFinished: Bool, variant: BuildVariant) -> Bool {
        guard variant == .release, welcomeFinished else { return false }
        // An installed 0.9.14 or earlier has never written the preference, so nothing is stored.
        guard let storedBuild else { return true }
        guard let stored = components(of: storedBuild), let running = components(of: runningBuild) else { return false }
        return stored.lexicographicallyPrecedes(running)
    }

    /// Whether the notice should be shown for a subscription state that has finished its check.
    /// A member who can't be reached is not told they lack a subscription.
    public static func shouldShow(for state: SubscriptionModel.State) -> Bool {
        switch state {
        case .disconnected, .expired:
            true
        case .connected(let member):
            !member.isPaid
        case .unknown, .awaitingCode, .unavailable:
            false
        }
    }

    /// What the notice says and offers.
    public struct Content: Equatable, Sendable, Identifiable {

        /// The part that depends on the connection state.
        public let lead: String
        /// The title of the button that connects the account, or nil when connecting would not help.
        public let connectTitle: String?

        /// The part every state shares.
        public static let ending = "Subscriptions support MarkupEditor development and enable you to install new updates inside the app, either manually or automatically. You'll feel better, and you can avoid seeing this annoying reminder every time you update!"

        public var message: String { lead + " " + Self.ending }
        public var id: String { lead }
    }

    /// The notice for a subscription state that has finished its check, or nil when none should be shown.
    public static func content(for state: SubscriptionModel.State) -> Content? {
        guard shouldShow(for: state) else { return nil }
        switch state {
        case .expired:
            return Content(
                lead: "You updated MarkupEditor, but your connection to https://markupeditor.app has expired. If you are a paid subscriber - thanks - press Reconnect below to enable updates. If not, please subscribe by pressing Subscribe below.",
                connectTitle: "Reconnect…")
        case .connected:
            return Content(
                lead: "You updated MarkupEditor. You are connected to https://markupeditor.app, but your account has no subscription. Please subscribe by pressing Subscribe below.",
                connectTitle: nil)
        default:
            return Content(
                lead: "You updated MarkupEditor, but you are not connected to https://markupeditor.app. If you are a paid subscriber - thanks - press Connect below to enable updates. If not, please subscribe by pressing Subscribe below.",
                connectTitle: "Connect…")
        }
    }

    /// The numeric parts of a build such as 20261215, 20261215.2 or 20261120U.
    /// A trailing U or E from builds made before the suffix was dropped is ignored.
    static func components(of build: String) -> [Int]? {
        var text = Substring(build)
        if let last = text.last, last == "U" || last == "E" { text = text.dropLast() }
        let parts = text.split(separator: ".", omittingEmptySubsequences: false)
        guard !parts.isEmpty else { return nil }
        var numbers: [Int] = []
        for part in parts {
            guard let number = Int(part) else { return nil }
            numbers.append(number)
        }
        return numbers
    }
}
