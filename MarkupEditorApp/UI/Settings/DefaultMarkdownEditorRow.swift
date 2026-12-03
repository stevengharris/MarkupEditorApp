//
//  DefaultMarkdownEditorRow.swift
//  MarkupEditorApp
//

import SwiftUI

/// A checkbox for whether this app opens Markdown files from Finder. Shared by the Settings window and the Welcome
/// flow through `EditingSettingsSection`.
struct DefaultMarkdownEditorRow: View {
    @State private var isDefault = DefaultMarkdownApp.isDefault
    @State private var errorMessage: String?

    var body: some View {
        LabeledContent("Markdown files:") {
            Toggle("Open with MarkupEditor", isOn: defaultBinding())
        }
        Text(errorMessage ?? "Use MarkupEditor to open .md files from Finder.")
            .font(.subheadline)
            .fixedSize(horizontal: false, vertical: true)
            .foregroundStyle(errorMessage == nil ? Color.secondary : Color.red)
            .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in
                isDefault = DefaultMarkdownApp.isDefault
            }
    }

    /// Declining the system confirmation surfaces as one of these rather than as a distinct error.
    private static func isDeclined(_ error: CocoaError) -> Bool {
        error.code == .userCancelled || error.code == .fileReadUnknown
    }

    /// Reads the system's current setting. The checkbox changes only once the system has, so a declined
    /// confirmation leaves it as it was.
    private func defaultBinding() -> Binding<Bool> {
        Binding(
            get: { isDefault },
            set: { wanted in
                Task {
                    do {
                        if wanted {
                            try await DefaultMarkdownApp.makeDefault()
                        } else {
                            try await DefaultMarkdownApp.relinquish()
                        }
                        errorMessage = nil
                    } catch let error as CocoaError where Self.isDeclined(error) {
                        // The user declined the system confirmation, which leaves the setting as it was.
                        errorMessage = nil
                    } catch {
                        errorMessage = "Could not change the default app: \(error.localizedDescription)"
                    }
                    isDefault = DefaultMarkdownApp.isDefault
                }
            }
        )
    }
}

#Preview {
    Form {
        DefaultMarkdownEditorRow()
    }
    .frame(width: 460, height: 120)
}
