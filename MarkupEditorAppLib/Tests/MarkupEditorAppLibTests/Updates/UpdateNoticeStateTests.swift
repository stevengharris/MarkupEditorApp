//
//  UpdateNoticeStateTests.swift
//  MarkupEditorAppLibTests
//

import Foundation
import Testing
@testable import MarkupEditorAppLib

@MainActor
struct UpdateNoticeStateTests {

    private let key = UpdateNoticeState.lastRunBuildKey

    private func makeDefaults() -> UserDefaults {
        let name = "UpdateNoticeStateTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: name)!
        defaults.removePersistentDomain(forName: name)
        return defaults
    }

    private func evaluate(_ state: UpdateNoticeState, _ defaults: UserDefaults, build: String = "20261215",
                          welcome: Bool = true, variant: BuildVariant = .release, testRun: Bool = false) {
        state.evaluate(defaults: defaults, runningBuild: build, welcomeFinished: welcome, variant: variant, isTestRun: testRun)
    }

    /// A state with a notice pending: the stored build is older than the running one.
    private func pendingState() -> UpdateNoticeState {
        let defaults = makeDefaults()
        defaults.set("20261120", forKey: key)
        let state = UpdateNoticeState()
        evaluate(state, defaults)
        return state
    }

    // MARK: Storing the build

    @Test func storesTheRunningBuild() {
        let defaults = makeDefaults()
        evaluate(UpdateNoticeState(), defaults)
        #expect(defaults.string(forKey: key) == "20261215")
    }

    @Test func storesBeforeAnyoneAsks() {
        let defaults = makeDefaults()
        let state = UpdateNoticeState()
        evaluate(state, defaults, welcome: false)
        #expect(defaults.string(forKey: key) == "20261215")
        #expect(!state.isPending)
    }

    @Test func betaAndSourceBuildsStoreButAreNotPending() {
        for variant in [BuildVariant.beta, .development] {
            let defaults = makeDefaults()
            let state = UpdateNoticeState()
            evaluate(state, defaults, variant: variant)
            #expect(defaults.string(forKey: key) == "20261215")
            #expect(!state.isPending)
        }
    }

    @Test func aTestRunStoresNothingAndIsNotPending() {
        let defaults = makeDefaults()
        defaults.set("20261120", forKey: key)
        let state = UpdateNoticeState()
        evaluate(state, defaults, testRun: true)
        #expect(defaults.string(forKey: key) == "20261120")
        #expect(!state.isPending)
    }

    // MARK: Pending

    @Test func upgradeFromAnEarlierBuildIsPending() {
        let defaults = makeDefaults()
        defaults.set("20261120", forKey: key)
        let state = UpdateNoticeState()
        evaluate(state, defaults)
        #expect(state.isPending)
    }

    @Test func relaunchOfTheSameBuildIsNotPending() {
        let defaults = makeDefaults()
        evaluate(UpdateNoticeState(), defaults)
        let second = UpdateNoticeState()
        evaluate(second, defaults)
        #expect(!second.isPending)
    }

    // MARK: Claiming

    @Test func claimShowsWhenTheMemberIsNotPaid() async {
        let state = pendingState()
        let show = await state.claim(after: Task {}, state: { .disconnected })
        #expect(show != nil)
    }

    @Test func claimDoesNotShowForAPaidMember() async {
        let state = pendingState()
        let paid = Member(email: "a@example.test", status: .paid)
        let show = await state.claim(after: Task {}, state: { .connected(paid) })
        #expect(show == nil)
    }

    @Test func aSecondClaimGetsNothing() async {
        let state = pendingState()
        _ = await state.claim(after: Task {}, state: { .disconnected })
        let again = await state.claim(after: Task {}, state: { .disconnected })
        #expect(again == nil)
    }

    @Test func aNoticeThatIsNotShownIsNotRepeated() async {
        let state = pendingState()
        let paid = Member(email: "a@example.test", status: .paid)
        _ = await state.claim(after: Task {}, state: { .connected(paid) })
        let again = await state.claim(after: Task {}, state: { .disconnected })
        #expect(again == nil)
    }

    @Test func claimWaitsForTheSubscriptionCheck() async {
        let state = pendingState()
        var resolved = SubscriptionModel.State.unknown
        let check = Task { @MainActor in
            await Task.yield()
            resolved = .disconnected
        }
        let show = await state.claim(after: check, state: { resolved })
        #expect(show != nil)
    }

    @Test func claimWithNothingPendingNeverReadsTheState() async {
        let state = UpdateNoticeState()
        var read = false
        let show = await state.claim(after: Task {}, state: { read = true; return .disconnected })
        #expect(show == nil)
        #expect(!read)
    }
}
