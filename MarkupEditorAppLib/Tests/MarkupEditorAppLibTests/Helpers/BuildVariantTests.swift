//
//  BuildVariantTests.swift
//  MarkupEditorAppLibTests
//

import Testing
import Foundation
@testable import MarkupEditorAppLib

struct BuildVariantTests {

    private let official: [String: Any] = ["MarkupEditorOfficialRelease": "YES"]
    private let beta: [String: Any] = ["MarkupEditorOfficialRelease": "YES", "MarkupEditorBeta": "YES"]

    @Test func officialMarkerIsRelease() {
        #expect(BuildVariant.resolve(from: official) == .release)
    }

    // Both Info.plists always carry the Beta key, empty for a release.
    @Test func officialMarkerWithEmptyBetaIsRelease() {
        let info: [String: Any] = ["MarkupEditorOfficialRelease": "YES", "MarkupEditorBeta": ""]
        #expect(BuildVariant.resolve(from: info) == .release)
    }

    @Test func officialAndBetaMarkersIsBeta() {
        #expect(BuildVariant.resolve(from: beta) == .beta)
    }

    @Test func noMarkersIsDevelopment() {
        #expect(BuildVariant.resolve(from: [:]) == .development)
        #expect(BuildVariant.resolve(from: nil) == .development)
    }

    @Test func betaMarkerWithoutOfficialMarkerIsDevelopment() {
        #expect(BuildVariant.resolve(from: ["MarkupEditorBeta": "YES"]) == .development)
    }

    @Test(arguments: ["", "$(MARKUPEDITOR_OFFICIAL_RELEASE)"])
    func emptyOrUnresolvedSettingIsDevelopment(value: String) {
        #expect(BuildVariant.resolve(from: ["MarkupEditorOfficialRelease": value]) == .development)
    }

    @Test func versionTextForEachVariant() {
        #expect(BuildVariant.versionString(version: "0.9.15", build: "20261215", variant: .release) == "0.9.15 (20261215)")
        #expect(BuildVariant.versionString(version: "0.9.15", build: "20261215", variant: .beta) == "0.9.15 (20261215) Beta")
        #expect(BuildVariant.versionString(version: "0.9.15", build: "20261215", variant: .development) == "0.9.15 (20261215) Development")
    }
}
