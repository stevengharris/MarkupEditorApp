//
//  MarkupEditorApp.swift
//  MarkupEditorApp
//
//  Created by Steven Harris on 4/17/26.
//

import SwiftUI
import MarkupEditor
import MarkupEditorAppLib

struct MarkupEditorApp: App {
    
    static let hasSetupPluginsKey = "hasSetupPluginsKey"
    static let hasSeenWelcomeKey = "hasSeenWelcomeKey"
    /// Scene id of the document window, which is also its `NSWindow` identifier.
    static let mainWindowID = "main"
    /// Scene id of the About window.
    static let aboutWindowID = "about"
    
    static var versionString: String { BuildVariant.versionString }

#if DEBUG
    /// Debug builds are source builds, which never show the update notice. This preference makes the
    /// notice logic treat the build as an official release, without changing the version shown.
    static let treatAsOfficialReleaseKey = "treatAsOfficialRelease"
#endif

    /// The variant the update notice decides by.
    static var noticeVariant: BuildVariant {
#if DEBUG
        if UserDefaults.standard.bool(forKey: treatAsOfficialReleaseKey) { return .release }
#endif
        return BuildVariant.current
    }

    /// Whether the update notice is waiting for a window to show it.
    static let updateNotice = UpdateNoticeState()
    /// The start-up subscription check, so the notice can wait for it instead of asking the site again.
    static let subscriptionCheck = Task { await SubscriptionModel.shared.refresh() }
    
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @State private var editLog = EditLog.shared
    
    @AppStorage(Self.hasSeenWelcomeKey) private var hasSeenWelcome = false
    @AppStorage(Self.hasSetupPluginsKey) private var hasSetupPlugins = false
    
    var body: some Scene {
        Window("MarkupEditor", id: Self.mainWindowID) {
            MarkupDocumentView()
                .environment(editLog)
        }
        .defaultSize(AppConfig.shared.documentWindowSize)
        Settings {
            SettingsView()
        }
        .defaultSize(width: 500, height: 400)
        .windowResizability(.automatic)
        Window("About MarkupEditor", id: Self.aboutWindowID) {
            AboutView()
        }
        .windowResizability(.contentSize)
        .restorationBehavior(.disabled)
        .defaultLaunchBehavior(.suppressed)
        Window("MarkupEditor", id: "welcome") {
            WelcomeView()
                .environment(editLog)
        }
        .windowResizability(.contentSize)
        .defaultLaunchBehavior(!hasSeenWelcome ? .presented : .automatic)
    }
    
    init() {
        _ = UpdateManager.shared
        AppControl.shared.reconcile()
        _ = Self.subscriptionCheck
        Self.updateNotice.evaluate(
            defaults: .standard,
            runningBuild: BuildVariant.build,
            welcomeFinished: UserDefaults.standard.bool(forKey: Self.hasSeenWelcomeKey),
            variant: Self.noticeVariant,
            isTestRun: SingleInstance.isTestRun
        )
        _ = SubscriptionModel.reconnectRefresher
        MarkupEditor.allowLocalImages = true
        // Keep WebKit from substituting curly quotes and em dashes as text is typed. A smart quote
        // breaks syntax highlighting in code blocks.
        UserDefaults.standard.set(false, forKey: "WebAutomaticQuoteSubstitutionEnabled")
        UserDefaults.standard.set(false, forKey: "WebAutomaticDashSubstitutionEnabled")
        // Set to true to allow the MarkupWKWebView to be inspectable from the Safari Development
        // menu in iOS/macCatalyst 16.4 or higher.
        MarkupEditor.isInspectable = true
        // The plugin folders and built-in exporters are set up once, at true first launch. No plugin
        // is installed by default.
        if !hasSetupPlugins {
            AppConfig.update { config in
                config.exporters = ExporterManager.setupOnLaunch(exporters: config.exporters, codeViews: config.codeViews, cacheDir: AppDelegate.webViewCacheDir)
            }
            CodeViewManager.setupOnLaunch()
            hasSetupPlugins = true
        }
        Self.seedTemplates()
        // Built-in exporters need no file, so an existing install picks up a newly added one here.
        AppConfig.update { config in
            config.exporters = ExporterManager.ensureBuiltIns(config.exporters)
        }
        // Internal plugins (currently just Metadata) are re-synced every launch, because they have
        // no user-facing update mechanism and an existing install must pick up a newer bundled copy.
        AppConfig.update { config in
            config.codeViews = CodeViewManager.syncInternalPlugins(exporters: config.exporters, codeViews: config.codeViews, resourceURL: Bundle.main.resourceURL, cacheDir: AppDelegate.webViewCacheDir)
        }
    }

    /// Writes the built-in templates into the templates folder. A template the user later deletes is
    /// not put back, because its name stays recorded.
    private static func seedTemplates() {
        TemplateSeeding.seed(into: .templates, index: BuiltInTemplates.index, data: BuiltInTemplates.data, defaults: .standard)
    }

}
