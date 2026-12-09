//
//  BuildVariant.swift
//  MarkupEditorAppLib
//

import Foundation

/// What kind of build is running, read from Info.plist keys baked in at build time
/// (MarkupEditorOfficialRelease, MarkupEditorBeta). Shared by MarkupEditorApp and
/// MarkupEditorCLI, each of which carries its own copy of those keys from the same
/// build settings.
public enum BuildVariant: Equatable {
    case release
    case beta
    case development

    /// A build without the official release marker is a development build, whatever
    /// else is set, so a build from source never claims to be a release.
    public static func resolve(from info: [String: Any]?) -> BuildVariant {
        guard (info?["MarkupEditorOfficialRelease"] as? String) == "YES" else { return .development }
        return (info?["MarkupEditorBeta"] as? String) == "YES" ? .beta : .release
    }

    public static var current: BuildVariant {
        resolve(from: Bundle.main.infoDictionary)
    }

    /// The word that follows the version and build. A release has none.
    var label: String? {
        switch self {
        case .release: nil
        case .beta: "Beta"
        case .development: "Development"
        }
    }

    /// Shared by MarkupEditorApp and MarkupEditorCLI -- Bundle.main resolves to whichever
    /// of the two is actually running, so one implementation here is correct for both.
    public static var version: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "unknown"
    }

    public static var build: String {
        Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "unknown"
    }

    public static var versionString: String {
        versionString(version: version, build: build, variant: current)
    }

    static func versionString(version: String, build: String, variant: BuildVariant) -> String {
        ["\(version) (\(build))", variant.label].compactMap { $0 }.joined(separator: " ")
    }
}
