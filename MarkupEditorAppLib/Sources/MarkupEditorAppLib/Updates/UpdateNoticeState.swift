//
//  UpdateNoticeState.swift
//  MarkupEditorAppLib
//

import Foundation

/// Remembers, for this launch, whether the update notice is waiting to be shown.
@MainActor
public final class UpdateNoticeState {

    /// The preference holding the build the previous launch ran.
    public static let lastRunBuildKey = "lastRunBuild"

    /// True from start-up until a window claims the notice.
    public private(set) var isPending = false

    public init() {}

    /// Decides whether a notice is due and records the running build.
    ///
    /// The build is stored here, at start-up, so a notice that is never shown (the app quits first,
    /// or the member turns out to be paid) is not repeated on the next launch. A test run neither
    /// decides nor stores, since it would otherwise change the preference of the copy the author uses.
    public func evaluate(defaults: UserDefaults, runningBuild: String, welcomeFinished: Bool, variant: BuildVariant, isTestRun: Bool) {
        guard !isTestRun else { return }
        let stored = defaults.string(forKey: Self.lastRunBuildKey)
        isPending = UpdateNotice.isDue(storedBuild: stored, runningBuild: runningBuild, welcomeFinished: welcomeFinished, variant: variant)
        defaults.set(runningBuild, forKey: Self.lastRunBuildKey)
    }

    /// Takes the pending notice for the calling window, so only one window shows it, and returns
    /// what to show once the subscription check has finished, or nil when nothing should be shown.
    public func claim(after check: Task<Void, Never>, state: @MainActor () -> SubscriptionModel.State) async -> UpdateNotice.Content? {
        guard isPending else { return nil }
        isPending = false
        await check.value
        return UpdateNotice.content(for: state())
    }
}
