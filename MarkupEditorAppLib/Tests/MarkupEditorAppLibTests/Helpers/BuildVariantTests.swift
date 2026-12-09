//
//  BuildVariantTests.swift
//  MarkupEditorAppLibTests
//

import Testing
import Foundation
@testable import MarkupEditorAppLib

struct BuildVariantTests {

    private let release: [String: Any] = ["MarkupEditorRelease": "YES"]
    private let beta: [String: Any] = ["MarkupEditorRelease": "YES", "MarkupEditorBeta": "YES"]

    @Test func releaseMarkerIsRelease() {
        #expect(BuildVariant.resolve(from: release) == .release)
    }

    // Both Info.plists always carry the Beta key, empty for a release.
    @Test func releaseMarkerWithEmptyBetaIsRelease() {
        let info: [String: Any] = ["MarkupEditorRelease": "YES", "MarkupEditorBeta": ""]
        #expect(BuildVariant.resolve(from: info) == .release)
    }

    @Test func releaseAndBetaMarkersIsBeta() {
        #expect(BuildVariant.resolve(from: beta) == .beta)
    }

    @Test func noMarkersIsDevelopment() {
        #expect(BuildVariant.resolve(from: [:]) == .development)
        #expect(BuildVariant.resolve(from: nil) == .development)
    }

    @Test func betaMarkerWithoutReleaseMarkerIsDevelopment() {
        #expect(BuildVariant.resolve(from: ["MarkupEditorBeta": "YES"]) == .development)
    }

    @Test(arguments: ["", "$(MARKUPEDITOR_RELEASE)"])
    func emptyOrUnresolvedSettingIsDevelopment(value: String) {
        #expect(BuildVariant.resolve(from: ["MarkupEditorRelease": value]) == .development)
    }

    @Test func versionTextForEachVariant() {
        #expect(BuildVariant.versionString(version: "0.9.15", build: "20261215", variant: .release) == "0.9.15 (20261215)")
        #expect(BuildVariant.versionString(version: "0.9.15", build: "20261215", variant: .beta) == "0.9.15 (20261215) Beta")
        #expect(BuildVariant.versionString(version: "0.9.15", build: "20261215", variant: .development) == "0.9.15 (20261215) Development")
    }
}
