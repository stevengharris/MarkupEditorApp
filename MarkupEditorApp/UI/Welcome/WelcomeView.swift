//
//  WelcomeView.swift
//  MarkupEditorApp
//
//  Created by Steven Harris on 10/19/26.
//

import SwiftUI
import MarkupEditorAppLib

struct WelcomeView: View {
    
    @AppStorage(MarkupEditorApp.hasSeenWelcomeKey) private var hasSeenWelcome = false
    @Environment(\.openWindow) private var openWindow
    @Environment(\.dismissWindow) private var dismissWindow
    @Environment(EditLog.self) private var editLog
    private enum Page {
        case thanks, editing, plugins
    }

    // Every page has exactly this width, so one with a wider minimum cannot push the others off-center.
    private let pageWidth: CGFloat = 420
    @State private var page = Page.thanks
    @State private var plugins = PluginsWelcomeModel()

    var body: some View {
        VStack(spacing: 16) {
            // All pages stay in the layout so the window is always as tall as the tallest one.
            ZStack {
                ThanksView(variant: BuildVariant.current)
                    .frame(width: pageWidth)
                    .pageVisibility(page == .thanks)
                // The pages with a description and a box are aligned at the top, so their text lines up.
                EditingWelcomeView()
                    .frame(width: pageWidth)
                    .frame(maxHeight: .infinity, alignment: .top)
                    .pageVisibility(page == .editing)
                PluginsWelcomeView(model: plugins)
                    .frame(width: pageWidth)
                    .frame(maxHeight: .infinity, alignment: .top)
                    .pageVisibility(page == .plugins)
            }
            .frame(width: pageWidth)
            HStack {
                Button("Next") {
                    next()
                }
                .buttonStyle(.borderedProminent)
                .disabled(plugins.isInstalling)
            }
        }
        .padding(20)
        .frame(width: 460)
        .onAppear {
            plugins.editLog = editLog
            // No document view exists to answer the unsaved-changes check a quit normally waits for.
            AppDelegate.skipTerminateCheck = true
        }
    }

    private func next() {
        switch page {
        case .thanks:
            page = .editing
        case .editing:
            page = .plugins
        case .plugins:
            Task {
                // Failures stay on the page once, so they can be read before moving on.
                if !plugins.failuresShown {
                    await plugins.installSelected()
                    if !plugins.failures.isEmpty {
                        plugins.failuresShown = true
                        return
                    }
                }
                finish()
            }
        }
    }

    private func finish() {
        hasSeenWelcome = true
        // The document window answers the unsaved-changes check from here on.
        AppDelegate.skipTerminateCheck = false
        AppDelegate.pendingWelcomeDocument = true
        openWindow(id: MarkupEditorApp.mainWindowID)
        dismissWindow(id: "welcome")
    }
}

#Preview {
    WelcomeView()
        .environment(EditLog())
}
