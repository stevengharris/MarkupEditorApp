//
//  UpdateNoticeTests.swift
//  MarkupEditorAppLibTests
//

import Testing
@testable import MarkupEditorAppLib

struct UpdateNoticeTests {

    private func due(stored: String?, running: String = "20261215", welcome: Bool = true,
                     variant: BuildVariant = .release) -> Bool {
        UpdateNotice.isDue(storedBuild: stored, runningBuild: running, welcomeFinished: welcome, variant: variant)
    }

    // MARK: Is a notice due

    @Test func firstInstallIsNotDue() {
        #expect(!due(stored: nil, welcome: false))
    }

    @Test func noStoredBuildAfterWelcomeIsDue() {
        #expect(due(stored: nil, welcome: true))
    }

    @Test func higherBuildIsDue() {
        #expect(due(stored: "20261120", running: "20261215"))
    }

    @Test func sameBuildIsNotDue() {
        #expect(!due(stored: "20261215", running: "20261215"))
    }

    @Test func lowerBuildIsNotDue() {
        #expect(!due(stored: "20261215", running: "20261120"))
    }

    @Test func betaIsNeverDue() {
        #expect(!due(stored: nil, variant: .beta))
        #expect(!due(stored: "20261120", variant: .beta))
    }

    @Test func sourceBuildIsNeverDue() {
        #expect(!due(stored: nil, variant: .development))
        #expect(!due(stored: "20261120", variant: .development))
    }

    @Test func revisionOfSameDayIsHigher() {
        #expect(due(stored: "20261215", running: "20261215.1"))
        #expect(due(stored: "20261215.1", running: "20261215.2"))
        #expect(due(stored: "20261215.2", running: "20261215.10"))
    }

    @Test func revisionOfSameDayIsNotLower() {
        #expect(!due(stored: "20261215.1", running: "20261215"))
    }

    @Test func oldSuffixedBuildsCompareByNumber() {
        #expect(due(stored: "20261120U", running: "20261215"))
        #expect(due(stored: "20261120E", running: "20261215"))
        #expect(!due(stored: "20261215U", running: "20261215"))
        #expect(!due(stored: "20261215E", running: "20261215"))
    }

    @Test func unreadableBuildIsNotDue() {
        #expect(!due(stored: "garbage", running: "20261215"))
        #expect(!due(stored: "20261120", running: "garbage"))
    }

    // MARK: Should it be shown

    private let paid = Member(email: "a@example.test", status: .paid)
    private let free = Member(email: "a@example.test", status: .free)

    @Test func shownWhenNeverConnected() {
        #expect(UpdateNotice.shouldShow(for: .disconnected))
    }

    @Test func shownWhenConnectedFree() {
        #expect(UpdateNotice.shouldShow(for: .connected(free)))
    }

    @Test func notShownWhenConnectedPaid() {
        #expect(!UpdateNotice.shouldShow(for: .connected(paid)))
    }

    @Test func notShownForCompedOrGift() {
        #expect(!UpdateNotice.shouldShow(for: .connected(Member(email: "a@example.test", status: .comped))))
        #expect(!UpdateNotice.shouldShow(for: .connected(Member(email: "a@example.test", status: .gift))))
    }

    @Test func shownWhenSessionExpired() {
        #expect(UpdateNotice.shouldShow(for: .expired(email: "a@example.test")))
    }

    @Test func notShownWhenSiteUnreachable() {
        #expect(!UpdateNotice.shouldShow(for: .unavailable(email: "a@example.test")))
    }

    @Test func notShownBeforeTheCheckFinishes() {
        #expect(!UpdateNotice.shouldShow(for: .unknown))
    }

    // MARK: What it says

    @Test func neverConnectedLeadsWithNotConnectedAndOffersConnect() throws {
        let content = try #require(UpdateNotice.content(for: .disconnected))
        #expect(content.lead.hasPrefix("You updated MarkupEditor, but you are not connected to https://markupeditor.app."))
        #expect(content.lead.contains("If you are a paid subscriber - thanks - press Connect below to enable updates."))
        #expect(content.connectTitle == "Connect…")
    }

    @Test func expiredLeadsWithExpiredAndOffersReconnect() throws {
        let content = try #require(UpdateNotice.content(for: .expired(email: "a@example.test")))
        #expect(content.lead.hasPrefix("You updated MarkupEditor, but your connection to https://markupeditor.app has expired."))
        #expect(content.lead.contains("press Reconnect below"))
        #expect(content.connectTitle == "Reconnect…")
    }

    @Test func connectedFreeSaysSoAndOffersNoConnect() throws {
        let content = try #require(UpdateNotice.content(for: .connected(free)))
        #expect(content.lead == "You updated MarkupEditor. You are connected to https://markupeditor.app, but your account has no subscription. Please subscribe by pressing Subscribe below.")
        #expect(content.connectTitle == nil)
    }

    @Test func everyShownStateEndsWithTheSameEnding() throws {
        let states: [SubscriptionModel.State] = [.disconnected, .expired(email: "a@example.test"), .connected(free)]
        for state in states {
            let content = try #require(UpdateNotice.content(for: state))
            #expect(content.message == content.lead + " " + UpdateNotice.Content.ending)
        }
        #expect(UpdateNotice.Content.ending.hasPrefix("Subscriptions support MarkupEditor development"))
    }

    @Test func noContentWhereNothingIsShown() {
        let paid = Member(email: "a@example.test", status: .paid)
        #expect(UpdateNotice.content(for: .connected(paid)) == nil)
        #expect(UpdateNotice.content(for: .unavailable(email: "a@example.test")) == nil)
        #expect(UpdateNotice.content(for: .unknown) == nil)
    }
}
