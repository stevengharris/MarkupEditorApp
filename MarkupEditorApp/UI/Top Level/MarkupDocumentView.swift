//
//  MarkupDocumentView.swift
//  MarkupEditorApp
//
//  Created by Steven Harris on 4/17/26.
//

import SwiftUI
import MarkupEditor
import MarkupEditorAppLib
import SplitView
import OSLog

internal import UniformTypeIdentifiers
internal import WebKit

/// Logger for JS-side errors reported with `alert: false` -- OSLog only, bypassing
/// EditLog so they don't show up in the user-visible Info panel.
private let errorLogger = Logger(subsystem: "com.stevengharris.MarkupEditorApp", category: "Script")

struct MarkupDocumentView: View {
    
    typealias ConfigKeys = AppConfig.ConfigKey
    typealias ToggledState = AppConfig.ToggledState
    
    @Environment(EditLog.self) private var editLog
    @Environment(\.openSettings) private var openSettings
    @Environment(\.openWindow) private var openWindow
    
    @ObservedObject var selectImage = MarkupEditor.selectImage
    
    @State private var document = MarkupDocument()  // The document we are editing, Markdown by default
    @State private var currentHtml = ""             // HTML for the MarkupEditorView when it starts or refreshes
    @State private var currentSource: String = ""   // HTML or Markdown that is shown in SourceView
    // UTF-16 code unit offset to place SourceView's cursor at when it next appears -- set
    // by handleToggleSource before flipping sourceShowing (Document -> Source), consumed
    // and cleared by SourceView itself.
    @State private var pendingSourceOffset: Int? = nil
    // UTF-16 offset where the block at `pendingSourceOffset` ends, so SourceView can scroll
    // the whole block into view. Set and cleared alongside `pendingSourceOffset`.
    @State private var pendingSourceEndOffset: Int? = nil
    // Top-level block index to restore the ProseMirror selection to once the next
    // MarkupWKWebView finishes loading -- set by handleToggleSource before flipping
    // sourceShowing (Source -> Document), consumed and cleared in markupDidLoad.
    @State private var pendingBlockIndex: Int? = nil
    // Pending suggestions saved when a settings change reloads the editor, put back by markupDidLoad.
    @State private var suggestionsToRestore: [Suggestion] = []
    // Live-tracked UTF-16 code unit offset of SourceView's current cursor position,
    // kept in sync by SourceView itself via its `currentOffset` binding. Read (not
    // consumed/cleared) by handleToggleSource when the user toggles away from source --
    // `nil` means "no selection change observed yet in this SourceView instance," not
    // "offset 0"; callers must supply their own fallback.
    @State private var sourceCursorOffset: Int? = nil
    @State private var documentPickerShowing: Bool = false
    @State private var sourceShowing: Bool = false
    @State private var popupAnchor: PopoverAttachmentAnchor = PopoverAttachmentAnchor.rect(.rect(CGRect.zero))
    @State private var showLinkDialog: Bool = false
    @State private var showImageDialog: Bool = false
    @State private var showTableDialog: Bool = false
    @State private var showTableEditDialog: Bool = false
    @State private var templateSheet: TemplateSheet?
    @State private var runDialog: RunShortcutModel?

    /// The sheet the template commands present: the chooser, or the form that names a new template.
    private enum TemplateSheet: Identifiable {
        case chooser
        case save(SaveTemplateRequest)

        var id: String {
            switch self {
            case .chooser: "chooser"
            case .save(let request): request.id.uuidString
            }
        }
    }

    /// A document being saved as a template: its Markdown and the images it refers to, captured when the
    /// command ran.
    private struct SaveTemplateRequest {
        let id = UUID()
        let draft: TemplateDraft
    }
    // Set right before handleSave writes the file, so the event that write triggers isn't
    // mistaken for an external change.
    @State private var ignoreNextExternalFileChange: Bool = false
    /// Set once the user agrees to overwrite the template this document was opened from, so later saves do not ask again.
    @State private var overwriteConfirmed = false

    @State private var infoHide = MarkupDocumentView.makeInfoHide()
    let docFraction = FractionHolder.usingUserDefaults(0.75, key: "docFraction")
    
    @AppStorage(ConfigKeys.toolbar) private var toolbarConfigJSON = ""
    @AppStorage(ConfigKeys.keymap) private var keymapConfigJSON = ""
    @AppStorage(ConfigKeys.behavior) private var behaviorConfigJSON = ""
    @State private var markupConfiguration: MarkupWKWebViewConfiguration
    @State private var configVersion = 0    // Used as id for MarkupEditorView to trigger redraw w/new toolbar
    /// The `configVersion` of the editor already reloaded because it lacked a plugin recorded in Settings.
    @State private var pluginReloadVersion: Int?
    @ScaledMetric(relativeTo: .title3) var iconSize: CGFloat = 22
    
    @AppStorage(MarkupEditorApp.hasSeenWelcomeKey) private var hasSeenWelcome = false
    
    var body: some View {
        //let _ = Self._printChanges()
        @Bindable var doc = document
        HSplit(
            left: {
                VStack(spacing: 0) {
                    if sourceShowing {
                        SourceView(
                            document: $document,
                            source: $currentSource,
                            pendingOffset: $pendingSourceOffset,
                            pendingEndOffset: $pendingSourceEndOffset,
                            currentOffset: $sourceCursorOffset
                        )
                    } else {
                        MarkupEditorView(
                            markupDelegate: self,
                            configuration: markupConfiguration,
                            html: $currentHtml,
                            placeholder: "Edit document...",
                            id: AppDelegate.webViewId
                        )
                        .id(configVersion)
                    }
                }
            },
            right: {
                InfoView(infoHide: infoHide)
            }
        )
        .fraction(docFraction)
        .hide(infoHide)
        .styling(inset: 0, visibleThickness: 1, hideSplitter: true)
        .onChange(of: toolbarConfigJSON) { _, _ in
            markupConfiguration.toolbarConfig = ToolbarConfig.fromDefaults().forMarkdownTables()
            reloadEditorForConfigChange()
        }
        // Keyed on pluginsRevision, not the exporters/codeViews arrays directly -- see
        // AppConfig.pluginsRevision for why watching the arrays isn't enough.
        .onChange(of: AppConfig.shared.pluginsRevision) { _, _ in
            markupConfiguration.pluginFiles = AppConfig.shared.pluginFilenames()
            reloadEditorForConfigChange()
        }
        .onChange(of: keymapConfigJSON) { _, _ in
            markupConfiguration.keymapConfig = KeymapConfig.fromDefaults()
            reloadEditorForConfigChange()
        }
        // spellcheck and autocorrect are always set together (see GeneralSettingsView's
        // spellingCorrectionBinding()), so watching spellcheck alone is sufficient.
        .onChange(of: AppConfig.shared.spellcheck) { _, _ in
            markupConfiguration.topLevelAttributes = AppConfig.shared.topLevelAttributes()
            reloadEditorForConfigChange()
        }
        .onChange(of: AppConfig.shared.columnWidth) { _, _ in
            MarkupEditor.selectedWebView?.applyColumnWidth()
        }
        // Both are fixed when the web view is created, so a change recreates it. One observer keeps the body cheap to type-check.
        .onChange(of: [AppConfig.shared.inlinePredictions, AppConfig.shared.writingTools]) { _, _ in
            markupConfiguration.allowsInlinePredictions = AppConfig.shared.inlinePredictions
            markupConfiguration.allowsWritingTools = AppConfig.shared.writingTools
            reloadEditorForConfigChange()
        }
        .popover(isPresented: $showImageDialog, attachmentAnchor: popupAnchor) {
            ImageInsertView(presented: $showImageDialog, prepareSource: cacheLocalImage)
        }
        .popover(isPresented: $showLinkDialog, attachmentAnchor: popupAnchor) {
            LinkInsertView(presented: $showLinkDialog)
        }
        .popover(isPresented: $showTableDialog, attachmentAnchor: popupAnchor) {
            TableInsertView(presented: $showTableDialog)
        }
        .popover(isPresented: $showTableEditDialog, attachmentAnchor: popupAnchor) {
            TableEditView(presented: $showTableEditDialog)
        }
        .updateNoticeAlert()
        .sheet(item: $runDialog) { model in
            RunShortcutView(model: model) { runDialog = nil }
        }
        .sheet(item: $templateSheet) { sheet in
            switch sheet {
            case .chooser:
                TemplateChooserView(
                    library: .templates,
                    onChoose: { item in
                        templateSheet = nil
                        // Asked after the choice, so browsing templates never prompts and the check sees the document as it is now.
                        Task {
                            guard await checkSave() else { return }
                            await handleNewFromTemplate(item)
                        }
                    },
                    onCancel: { templateSheet = nil })
            case .save(let request):
                AddTemplateView(
                    title: "Save as Template", detail: "The document and its images are copied into the templates folder.",
                    confirmTitle: "Save", name: request.draft.name, description: "",
                    onConfirm: { name, description in
                        templateSheet = nil
                        saveAsTemplate(request, name: name, description: description)
                    },
                    onCancel: { templateSheet = nil })
            }
        }
        // Consolidate menu items into a single .task modifier
        .task {
            let names: [Notification.Name] = [
                .menuNewDocument, .menuNewFromTemplate, .menuSaveAsTemplate, .menuOpenDocument, .menuSaveDocument,
                .menuSaveAsDocument, .menuToggleSource, .menuToggleToolbar, .menuToggleSidePanel, .menuShowSettings,
                .menuOpenRecentDocument, .openDocumentURL, .menuExport, .menuRunShortcut, .menuShowAbout, .showReleaseNotes,
                .menuQuitApplication, NSWindow.willCloseNotification,
            ]
            await withTaskGroup(of: Void.self) { group in
                for name in names {
                    group.addTask {
                        await listenForMenuNotifications(named: name)
                    }
                }
            }
        }
        // Restarts automatically (cancelling any prior watch) whenever document.url changes --
        // Open, Save As, or a new document going from nil to a real path. Runs only while a
        // real file is open.
        .task(id: document.url) {
            guard let url = document.url else { return }
            for await changedURL in FileChangeWatcher.watch(path: url.path(percentEncoded: false)) {
                await handleExternalFileChange(at: changedURL)
            }
        }
        .onAppear { AppControl.shared.document = document }
        .onChange(of: sourceShowing) { _, showing in
            AppControl.shared.sourceShowing = showing
            AppControl.shared.sourceText = currentSource
        }
        .onChange(of: currentSource) { _, source in AppControl.shared.sourceText = source }
#if DEBUG
        .task {
            for await _ in NotificationCenter.default.notifications(named: .menuClearUserDefaults) {
                let ud = UserDefaults.standard
                ud.removeObject(forKey: MarkupEditorApp.hasSeenWelcomeKey)
                ud.removeObject(forKey: MarkupEditorApp.hasSetupPluginsKey)
                ud.removeObject(forKey: UpdateNoticeState.lastRunBuildKey)
                ud.removeObject(forKey: MarkupEditorApp.treatAsReleaseKey)
                ud.removeObject(forKey: TemplateSeeding.seededKey)
                ud.removeObject(forKey: ConfigKeys.toolbar)
                ud.removeObject(forKey: ConfigKeys.keymap)
                ud.removeObject(forKey: ConfigKeys.behavior)
                ud.removeObject(forKey: ConfigKeys.app)
                ud.removeObject(forKey: AppControl.enabledKey)
                ud.removeObject(forKey: AppControl.restrictImagesKey)
                ud.removeObject(forKey: AppControl.privacyAcknowledgedKey)
                ud.removeObject(forKey: AppControl.consentKey)
                ud.removeObject(forKey: UserDefaultsApprovalStore.defaultsKey)
                ud.removeObject(forKey: SubscriptionModel.lastEmailKey)
                ud.removeObject(forKey: SubscriptionModel.updateDefaultsAppliedKey)
                ud.removeObject(forKey: GeneralSettingsView.settingGroupKey)
                ud.removeObject(forKey: ToolbarSettingsView.settingGroupKey)
                ud.removeObject(forKey: KeymapSettingsView.settingGroupKey)
                ud.removeObject(forKey: SettingsView.selectedTabKey)
                for key in ud.dictionaryRepresentation().keys where key.hasPrefix("parentDirBookmark:") {
                    ud.removeObject(forKey: key)
                }
            }
        }
        .task {
            for await _ in NotificationCenter.default.notifications(named: .menuClearCacheDir) {
                guard let cacheUrl = MarkupEditor.selectedWebView?.baseUrl else { return }
                let alert = NSAlert()
                alert.messageText = "Clear all files in \(cacheUrl.path(percentEncoded: false))?"
                alert.addButton(withTitle: "Clear")
                alert.addButton(withTitle: "Cancel")
                alert.alertStyle = .warning
                let response = alert.runModal()
                switch response {
                case .alertFirstButtonReturn:
                    do {
                        try FileManager.default.contentsOfDirectory(at: cacheUrl, includingPropertiesForKeys: nil)
                            .forEach { try FileManager.default.removeItem(at: $0) }
                    } catch let error {
                        print("Error: \(error.localizedDescription)")
                    }
                default:
                    return
                }
            }
        }
        .task {
            for await _ in NotificationCenter.default.notifications(named: .menuForgetLastRunBuild) {
                UserDefaults.standard.removeObject(forKey: UpdateNoticeState.lastRunBuildKey)
            }
        }
        .task {
            for await _ in NotificationCenter.default.notifications(named: .resetWelcome) {
                hasSeenWelcome = false
                openWindow(id: "welcome")
            }
        }
#endif
        .onOpenURL { url in
            OpenURLRoute.dispatch(url) { url in
                if MarkupEditor.selectedWebView != nil {
                    AppDelegate.pendingFinderURL = nil
                    Task {
                        guard await checkSave() else { return }
                        await openDocument(at: url)
                    }
                } else {
                    AppDelegate.pendingFinderURL = url
                }
            }
        }
        .fileImporter(isPresented: $documentPickerShowing, allowedContentTypes: [.html], allowsMultipleSelection: false) { result in
            if case .success(let urls) = result, let url = urls.first {
                Task { await openDocument(at: url) }
            }
        }
        .fileImporter(isPresented: $selectImage.value, allowedContentTypes: MarkupEditor.supportedImageTypes, allowsMultipleSelection: false) { result in
            if case .success(let urls) = result, let url = urls.first {
                let accessing = url.startAccessingSecurityScopedResource()
                defer { if accessing { url.stopAccessingSecurityScopedResource() } }
                imageSelected(url: url)
            }
        }
        .onDisappear { MarkupEditor.selectedWebView = nil }
        .toolbarRole(.editor)
        .toolbar(removing: .title)
        .toolbar {
            AppToolbarView(
                url: $doc.url,
                toolbarConfigJSON: $toolbarConfigJSON,
                infoHide: infoHide,
                toggleToolbar: toggleToolbar
            )
        }
    }

    private static let infoHideKey = "infoHide"
    private static let infoVisibleValue = "visible"

    /// The holder for the Info side of the split. It starts hidden, and the user's choice is stored
    /// explicitly, because `usingUserDefaults` removes the key when the side is shown, which would
    /// make a visible Info view indistinguishable from never having chosen.
    private static func makeInfoHide() -> SideHolder {
        let stored = UserDefaults.standard.string(forKey: infoHideKey)
        let initial: SplitSide? = switch stored {
        case nil: .secondary
        case infoVisibleValue: nil
        default: stored.flatMap(SplitSide.init(rawValue:))
        }
        return SideHolder(initial, setter: { side in
            UserDefaults.standard.set(side?.rawValue ?? infoVisibleValue, forKey: infoHideKey)
        })
    }

    init() {
        // The markupConfiguration must be set before the first render.
        let config = MarkupWKWebViewConfiguration()
        config.toolbarConfig = ToolbarConfig.fromDefaults().forMarkdownTables()
        config.keymapConfig = KeymapConfig.fromDefaults()
        config.behaviorConfig = BehaviorConfig.fromDefaults()
        config.delegate = "MarkupEditorDelegate"
        config.topLevelAttributes = AppConfig.shared.topLevelAttributes()
        config.allowsInlinePredictions = AppConfig.shared.inlinePredictions
        config.allowsWritingTools = AppConfig.shared.writingTools
        config.userScriptFile = "markupeditor-app.js"
        config.userCssFile = "markupeditor-app.css"
        config.pluginFiles = AppConfig.shared.pluginFilenames()
        _markupConfiguration = State(initialValue: config)
    }
    
    //MARK: Config

    /// Show or hide the editor toolbar, as the toolbar button and the View menu do.
    private func toggleToolbar() {
        let newVisible = AppConfig.shared.isHidden()
        AppConfig.update { config in
            config.toggledState = newVisible ? AppConfig.ToggledState.visible.rawValue : AppConfig.ToggledState.hidden.rawValue
        }
        // Reset toolbarConfig inside of markupConfiguration so it displays properly initially
        var toolbarConfig = markupConfiguration.toolbarConfig
        toolbarConfig?.visibility["toolbar"] = newVisible
        markupConfiguration.toolbarConfig = toolbarConfig
        // Then save it, which triggers the .onChange(of: toolbarConfigJSON)
        if let toolbarConfig, let json = toolbarConfig.asJSON(), json != toolbarConfigJSON {
            toolbarConfigJSON = json
        } else {
            assertionFailure("ToolbarConfig encoding failed unexpectedly")
        }
    }
    
    /// Load the markupConfiguration with the configuration data from the JSON for each type of config.
    private func applyStoredConfigOverrides() {
        markupConfiguration.toolbarConfig = Self.decodeConfig(ToolbarConfig.self, from: toolbarConfigJSON)?.forMarkdownTables()
        markupConfiguration.keymapConfig = Self.decodeConfig(KeymapConfig.self, from: keymapConfigJSON)
        markupConfiguration.behaviorConfig = Self.decodeConfig(BehaviorConfig.self, from: behaviorConfigJSON)
    }
    
    /// Return an instance of the particular config that is defined in `json`
    static func decodeConfig<T: Decodable>(_ type: T.Type, from json: String) -> T? {
        guard !json.isEmpty, let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }
    
    /// Fetch the current web view's HTML and bump configVersion, forcing MarkupEditorView to redraw via .id(configVersion).
    /// The pending suggestions are kept and put back into the new editor, whose document is the same.
    private func reloadEditorForConfigChange() {
        Task {
            // With the source view showing, the suggestions were already discarded when it was entered.
            suggestionsToRestore = sourceShowing ? [] : await AppControl.pendingSuggestions(in: MarkupEditor.selectedWebView)
            currentHtml = await getCurrentContents().html ?? ""
            configVersion += 1
        }
    }

    /// Puts suggestions saved before an editor reload into the new editor, and says so when some cannot be restored.
    private func restoreSuggestions(_ saved: [Suggestion], in view: MarkupWKWebView) async {
        let lost = await AppControl.restoreSuggestions(saved, in: view)
        await AppControl.shared.refreshPendingSuggestions(in: view)
        guard let warning = AppControl.restoreLossWarning(lost: lost, of: saved.count) else { return }
        let alert = NSAlert()
        alert.messageText = warning.message
        alert.informativeText = warning.detail
        alert.alertStyle = .informational
        alert.runModal()
    }
    
    // MARK: - Menu operations

    /// Listen for and dispatch all notifications posted under `name`.
    private func listenForMenuNotifications(named name: Notification.Name) async {
        for await notification in NotificationCenter.default.notifications(named: name) {
            await handleMenuNotification(notification)
        }
    }

    /// Settings closes with the document window. Other windows closing, such as Sparkle's dialogs,
    /// or system text-input windows, must leave it open.
    static func dismissesSettings(whenClosingWindow identifier: String?) -> Bool {
        identifier == MarkupEditorApp.mainWindowID
    }

    /// Handle the notifications we get when a menu item is picked. This style avoids having lots of
    /// .onChange modifiers and makes it easier to see in one place.
    private func handleMenuNotification(_ notification: Notification) async {
        switch notification.name {
        case .menuNewDocument:
            await handleNew()
        case .menuNewFromTemplate:
            templateSheet = .chooser
        case .menuSaveAsTemplate:
            await handleSaveAsTemplate()
        case .menuOpenDocument:
            await handleOpen()
        case .menuSaveDocument:
            await handleSave()
        case .menuSaveAsDocument:
            await handleSaveAs()
        case .menuToggleSource:
            await handleToggleSource()
        case .menuToggleToolbar:
            toggleToolbar()
        case .menuToggleSidePanel:
            withAnimation { infoHide.toggle() }
        case .menuShowSettings:
            openSettings()
        case .menuShowAbout:
            openWindow(id: MarkupEditorApp.aboutWindowID)
        case .showReleaseNotes:
            await handleShowReleaseNotes()
        case .menuOpenRecentDocument, .openDocumentURL:
            guard let url = notification.object as? URL else { return }
            await handleOpenRecent(url: url)
        case .menuExport:
            guard let plugin = notification.userInfo?["plugin"] as? Plugin else { return }
            await handleExport(plugin: plugin)
        case .menuRunShortcut:
            guard let name = notification.userInfo?["name"] as? String else { return }
            handleRunShortcut(name)
        case .menuQuitApplication:
            await handleQuit()
        case NSWindow.willCloseNotification:
            let closing = (notification.object as? NSWindow)?.identifier?.rawValue
            guard Self.dismissesSettings(whenClosingWindow: closing) else { return }
            NotificationCenter.default.post(name: .dismissSettings, object: nil)
        default:
            break
        }
    }
    
    /// Open a new Markdown document
    private func handleNew() async {
        guard let webView = MarkupEditor.selectedWebView else { return }
        guard await checkSave() else { return }
        editLog.info("Opening a new document", category: "Document")
        clearPendingSelectionRestoreState()
        // Not routed through seedMetadataBlock/setHTML: document.metadata is empty again
        // immediately after document.reset() below, so seeding would be a no-op, while
        // webView.emptyDocument() also clears MU's selectedID, which setHTML alone does not.
        await webView.emptyDocument()
        webView.enableTaskLists()
        document.setSource("", documentType: .md)
        currentHtml = MarkupDocument.emptyHTML
        currentSource = MarkupDocument.emptyMarkdown
        document.reset()
        NSApplication.shared.mainWindow?.representedURL = nil
    }

    /// Asks for a name and description for a template made from the document as it would be saved now. Only
    /// a Markdown document can be a template.
    private func handleSaveAsTemplate() async {
        let markdown = document.isHTMLish ? nil : await getCurrentContents().markdown
        do {
            let draft = try UserLibrary.draft(
                isHTML: document.isHTMLish, markdown: markdown,
                assets: markdown.map(document.localImageSrcsInMarkdown) ?? [], documentURL: document.url)
            templateSheet = .save(SaveTemplateRequest(draft: draft))
        } catch let error as TemplateDraftError {
            reportFailure(error.message, detail: error.detail)
        } catch {
            reportFailure("This document cannot be saved as a template.", detail: error.localizedDescription)
        }
    }

    private func saveAsTemplate(_ request: SaveTemplateRequest, name: String, description: String) {
        guard let baseUrl = MarkupEditor.selectedWebView?.baseUrl else {
            reportFailure("The editor is not available, so the template was not saved.")
            return
        }
        do {
            let item = try UserLibrary.templates.add(
                markdown: request.draft.markdown, name: name, description: description, assets: request.draft.assets, from: baseUrl)
            editLog.info("Saved the template \(item.manifest.name)", category: "Template")
            NotificationCenter.default.post(name: .templatesDidChange, object: nil)
        } catch {
            reportFailure("Could not save the template: \(error.localizedDescription)")
        }
    }

    /// Replaces the document with an untitled copy of `item`'s document. The caller has already dealt with
    /// unsaved changes. The item's images are copied into the editor's cache directory as they are for any
    /// opened document, and the first save writes them beside the new file. Everything that can fail runs
    /// before the editor is emptied, so a failure leaves the current document alone.
    private func handleNewFromTemplate(_ item: UserLibraryItem) async {
        guard let webView = MarkupEditor.selectedWebView else { return }
        editLog.info("Opening a new document from the \(item.manifest.name) template", category: "Template")
        clearPendingSelectionRestoreState()
        do {
            let prepared = try await TemplateOpening.prepare(item, document: document, imagesTo: webView.baseUrl) {
                try await importMarkdown($0, in: webView)
            }
            await webView.emptyDocument()
            document.reset()
            document.openUntitled(markdown: prepared.markdown, metadata: prepared.metadata)
            // Save is a no-op without changes, and a copy of a template should still ask where to go.
            document.hasChanges = true
            try setHTML(document.seedMetadataBlock(in: prepared.html))
            currentSource = prepared.markdown
            NSApplication.shared.mainWindow?.representedURL = nil
        } catch {
            reportFailure("The template \(item.manifest.name) could not be opened: \(error.localizedDescription)")
        }
    }

    /// Open the release notes bundled with the app as an untitled document, after dealing with unsaved
    /// changes. Saving it asks for a location instead of writing back to the bundle.
    private func handleShowReleaseNotes() async {
        openWindow(id: MarkupEditorApp.mainWindowID)
        guard await checkSave() else { return }
        guard let webView = MarkupEditor.selectedWebView,
              let url = Bundle.main.url(forResource: "release-notes", withExtension: "md") else {
            reportFailure("The release notes could not be found.")
            return
        }
        clearPendingSelectionRestoreState()
        do {
            let markdown = try String(contentsOf: url, encoding: .utf8)
            let (html, metadata) = try await importMarkdown(markdown, in: webView)
            await webView.emptyDocument()
            document.reset()
            document.openUntitled(markdown: markdown, metadata: metadata)
            try setHTML(document.seedMetadataBlock(in: html))
            currentSource = markdown
            NSApplication.shared.mainWindow?.representedURL = nil
        } catch {
            reportFailure("The release notes could not be opened: \(error.localizedDescription)")
        }
    }

    /// Let the user select a file to open, and then open it
    private func handleOpen() async {
        guard await checkSave() else { return }
        let panel = NSOpenPanel()
        panel.allowedContentTypes = DocumentType.utTypes()
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = true
        panel.canChooseFiles = true
        guard panel.runModal() == .OK, let url = panel.url else { return }
        await openDocument(at: url)
    }

    /// Ensures a stored parent-directory bookmark exists for `url` when it has local images to read.
    /// A Finder open grants only the file. The NSOpenPanel grant also covers the parent for HTML
    /// (public.html) but not for Markdown, so HTML first tries a silent bookmark and Markdown always
    /// asks. When no usable bookmark results, ask for the containing folder. Must run while access
    /// to `url` is active.
    private func grantParentAccessIfNeeded(for url: URL) {
        guard let docType = DocumentType.for(url: url),
              let content = try? String(contentsOf: url, encoding: .utf8) else { return }
        let hasLocalImages = switch docType {
        case .md: !document.localImageSrcsInMarkdown(content).isEmpty
        case .html: !document.localImageSrcs(in: content).isEmpty
        }
        guard hasLocalImages, document.resolveParentDirBookmark(for: url) == nil else { return }
        if docType == .html {
            document.storeParentDirBookmark(for: url)
            if document.resolveParentDirBookmark(for: url) != nil { return }
        }
        let dirPanel = NSOpenPanel()
        dirPanel.canChooseFiles = false
        dirPanel.canChooseDirectories = true
        dirPanel.directoryURL = url.deletingLastPathComponent()
        dirPanel.prompt = "Grant Access"
        dirPanel.message = "This document uses local images. Grant read access to the containing folder to display them."
        if dirPanel.runModal() == .OK, let dirURL = dirPanel.url {
            document.storeParentDirBookmark(for: url, using: dirURL)
        }
    }

    /// Copies a relative image from beside the document into the editor's folder, which is where the web
    /// view loads relative sources from. Opening a document does this for the images it references; an
    /// image typed into the insert dialog needs it too.
    private func cacheLocalImage(src: String) {
        do {
            try LocalImageCache.cache([src], for: document, in: MarkupEditor.selectedWebView)
        } catch {
            editLog.error("Error copying image \(src): \(error.localizedDescription)", category: "Document")
        }
    }

    /// Toggle the source view. Trigger a content refresh of the new view that opens.
    ///
    /// Both directions capture a selection-preservation target BEFORE the toggle and
    /// store it in `pendingSourceOffset`/`pendingBlockIndex`, consumed by SourceView's
    /// own `.onAppear` and by `markupDidLoad` respectively. HTML documents are excluded
    /// in both directions: `document.isHTMLish` sources are raw HTML, and
    /// blockIndexAtOffset/offsetForBlockIndex are markdown-it based -- applying them to
    /// HTML would produce a meaningless offset, not just an imprecise one, so this skips
    /// restore entirely for HTML documents rather than risk that.
    private func handleToggleSource() async {
        if !sourceShowing {
            guard await confirmDiscardingSuggestions(AppControl.sourceSwitchAlert) else { return }
            // Document -> Source. Capture the ProseMirror selection's top-level block
            // index BEFORE setDocumentSourceFromView() -- the webView's live doc is still
            // the one the selection was captured against. Convert to a UTF-16 offset
            // AFTER that call, against the freshly-derived currentSource, since
            // offsetForBlockIndex measures against the actual text SourceView is about
            // to display (frontmatter injected, HTML-ish handling applied, etc. --
            // whatever setDocumentSourceFromView() just did).
            let webView = MarkupEditor.selectedWebView
            let blockIndex = await webView?.getSelectionBlockIndex()
            await setDocumentSourceFromView()
            if document.isHTMLish {
                pendingSourceOffset = nil
                pendingSourceEndOffset = nil
            } else if let blockIndex, let webView {
                let start = await webView.offsetForBlockIndex(markdownText: currentSource, index: blockIndex)
                pendingSourceOffset = start
                // offsetForBlockIndex clamps past the last block to the last block's start, so an
                // end that does not move past the start means "to the end of the text".
                let next = await webView.offsetForBlockIndex(markdownText: currentSource, index: blockIndex + 1)
                if let start, let next, next > start {
                    pendingSourceEndOffset = next
                } else if start != nil {
                    pendingSourceEndOffset = currentSource.utf16.count
                } else {
                    pendingSourceEndOffset = nil
                }
            } else {
                pendingSourceOffset = nil
                pendingSourceEndOffset = nil
            }
            withAnimation(.easeInOut(duration: 0.25)) { sourceShowing.toggle() }
        } else {
            // Source -> Document. Capture SourceView's live cursor offset (sourceCursorOffset,
            // kept in sync by SourceView itself; nil means "no selection change observed
            // in this instance," treated as the top of the document -- a harmless,
            // accepted approximation, not a bug) and convert it to a top-level block
            // index against the CURRENT currentSource. setCurrentHtmlFromSource() only
            // derives currentHtml from currentSource -- it doesn't mutate currentSource --
            // so this capture is independent of whether it runs before or after; captured
            // first to keep the "capture, then transition, then toggle" shape symmetric
            // with the other direction.
            //
            // blockIndexAtOffset is a pure markdown-text function (no dependency on the
            // CALLING webView's own loaded document), so the still-alive-but-orphaned
            // webView from before this toggle (MarkupEditorView's branch isn't mounted
            // while sourceShowing is true, so there is no "current" webView in the normal
            // sense) is a valid bridge to call it through.
            if document.isHTMLish {
                pendingBlockIndex = nil
            } else {
                let offset = sourceCursorOffset ?? 0
                pendingBlockIndex = await MarkupEditor.selectedWebView?.blockIndexAtOffset(markdownText: currentSource, offset: offset)
            }
            await setCurrentHtmlFromSource()
            withAnimation(.easeInOut(duration: 0.25)) { sourceShowing.toggle() }
        }
    }

    /// Clears both selection-restore targets (and the live-tracked source cursor offset
    /// that feeds one of them) so a value captured for one document/toggle can never be
    /// misapplied to a different one that replaces it before the value is consumed.
    /// `pendingBlockIndex` in particular is set just before `sourceShowing.toggle()`
    /// returns, well before the new MarkupWKWebView's async `loadInitialHtml` actually
    /// fires `markupDidLoad` -- a user CAN trigger a New/Open in that window, since
    /// `handleToggleSource()` doesn't await the new webview's load. Called from every
    /// place a document can change out from under a pending value: handleNew() and
    /// openDocument(at:) (the shared entry point for Open, Open Recent, onOpenURL, and
    /// the pendingURL branch of markupDidLoad itself).
    private func clearPendingSelectionRestoreState() {
        pendingSourceOffset = nil
        pendingSourceEndOffset = nil
        pendingBlockIndex = nil
        sourceCursorOffset = nil
    }

    /// The user selected a file from the Open Recent menu
    private func handleOpenRecent(url: URL) async {
        guard await checkSave() else { return }
        await openDocument(at: url)
    }
    
    /// Quit the app if `checkSave` passes, and make sure settings is also closed
    private func handleQuit() async {
        guard await checkSave() else { return }
        if AppDelegate.isRespondingToTerminateQuery {
            // Cmd+Q path: applicationShouldTerminate returned .terminateLater
            AppDelegate.isRespondingToTerminateQuery = false
            NSApp.reply(toApplicationShouldTerminate: true)
        } else {
            // Close-button path: window is still open; terminate now
            AppDelegate.skipTerminateCheck = true
            NSApp.terminate(nil)
        }
    }

    //MARK: Shared functions
    
    /// Keep track of the URL we are working on in recentDocuments and show in the window title bar
    private func track(url: URL) {
        if !MarkupDocument.isAppOwned(url) { NSDocumentController.shared.noteNewRecentDocumentURL(url) }
        NSApplication.shared.mainWindow?.representedURL = url
    }
    
    /// For now, just show an error in the log, but in longer run, show notification breadcrumbs
    private func showError(_ message: String) {
        editLog.error(message, category: "Document")
    }

    /// Logs `message` and tells the user, for something they just asked for that did not happen.
    private func reportFailure(_ message: String, detail: String? = nil) {
        showError(detail.map { "\(message) \($0)" } ?? message)
        let alert = NSAlert()
        alert.messageText = message
        if let detail { alert.informativeText = detail }
        alert.alertStyle = .warning
        alert.runModal()
    }
    
    /// Let the MarkupDelegate deal with the `url` that identifies an image to add to the document
    private func imageSelected(url: URL) {
        guard let selectedWebView = MarkupEditor.selectedWebView else { return }
        markupImageToAdd(selectedWebView, url: url)
    }
    
    /// Asks before an editor that holds pending suggestions is replaced, since the editor that follows does not have
    /// them. `alertFor` makes the alert from the pending count. Returns true to proceed.
    private func confirmDiscardingSuggestions(_ alertFor: (Int) -> NSAlert?) async -> Bool {
        let pending = await AppControl.pendingSuggestionCount(in: MarkupEditor.selectedWebView)
        guard let alert = alertFor(pending) else { return true }
        return alert.runModal() == .alertSecondButtonReturn
    }

    /// Ask before the document is closed or replaced: whether to discard pending suggestions, and a
    /// save/discard/cancel alert if the document has unsaved changes. Returns true to proceed, false if the user cancelled.
    private func checkSave() async -> Bool {
        // With the source view showing, the editor and its suggestions are already gone.
        if !sourceShowing {
            guard await confirmDiscardingSuggestions(AppControl.discardAlert) else { return false }
        }
        guard document.hasChanges else { return true }
        let alert = NSAlert()
        alert.messageText = "Do you want to save the changes to this document?"
        alert.informativeText = "Your changes will be lost if you don't save them."
        alert.addButton(withTitle: "Save")
        alert.addButton(withTitle: "Don't Save")
        alert.addButton(withTitle: "Cancel")
        alert.alertStyle = .warning
        switch alert.runModal() {
        case .alertFirstButtonReturn:
            await handleSave()
            return !document.hasChanges
        case .alertSecondButtonReturn:  // Don't modify the hasChanges state
            return true
        default:
            return false
        }
    }
    
    /// Set the HTML contents of the MarkupWKWebView
    func setHTML(_ html: String?) throws {
        guard let webView = MarkupEditor.selectedWebView else {
            throw MarkupDocumentError.noWebViewAvailable
        }
        guard let html else {
            throw MarkupDocumentError.couldNotSetHTML
        }
        webView.setHtml(html)
        webView.enableTaskLists(!document.isHTMLish)
        currentHtml = html
    }
    
    /// Set the document's `source` based on the contents of the MarkupWKWebView.
    private func setDocumentSourceFromView() async {
        guard let webView = MarkupEditor.selectedWebView else { return }
        guard let html = await webView.getHtml() else { return }
        // Refresh document.metadata from the metadata code_block's current text; never
        // clears it when no block is found.
        var metadataWarnings: [String] = []
        document.syncMetadata(fromHTML: html, warnings: &metadataWarnings)
        editLog.warnings(metadataWarnings, context: "Reading the document metadata", category: "Document")
        if document.isHTMLish {
            document.setSource(html)
            currentSource = html
        } else {
            do {
                // Source view shows the complete document, frontmatter included, not just
                // the body -- document.metadata stays the source of truth; this renders it.
                let bodyMarkdown = try await getMarkdown(from: html, preserve: true)
                let markdown = document.injectYAMLFrontMatter(into: bodyMarkdown, preserve: true)
                document.setSource(markdown)
                currentSource = markdown
            } catch {
                showError(error.localizedDescription)
            }
        }
    }

    /// Set the `currentHtml` based on the `currentSource` that was set in SourceView.
    private func setCurrentHtmlFromSource() async {
        if document.isHTMLish {
            currentHtml = currentSource
        } else {
            // The source text is what the editor content is about to be loaded from.
            document.setBaseText(currentSource)
            do {
                currentHtml = try await getHTML(from: currentSource)
            } catch {
                showError(error.localizedDescription)
            }
        }
    }
    
    /// Called when FileChangeWatcher detects that document.url's file changed outside the app
    /// (e.g. edited in Xcode) or was renamed to `newURL` (e.g. renamed in Finder).
    ///
    /// A pure rename doesn't touch content -- nothing to reload, nothing at risk of being
    /// overwritten -- so it's just followed silently. Only an actual content change prompts,
    /// and only when it would overwrite unsaved edits; otherwise it reloads silently since
    /// there's nothing local to lose.
    private func handleExternalFileChange(at newURL: URL) async {
        guard !ignoreNextExternalFileChange else {
            ignoreNextExternalFileChange = false
            return
        }
        guard let currentURL = document.url else { return }

        if newURL != currentURL {
            document.url = newURL
            track(url: newURL)
            return
        }

        // A deleted file leaves nothing to reload. A writer that replaces a file by unlinking it first
        // briefly looks the same, so look again before deciding it is gone.
        if !FileManager.default.fileExists(atPath: currentURL.path(percentEncoded: false)) {
            try? await Task.sleep(for: .milliseconds(300))
            // The document moved on while waiting, so this event is stale.
            guard document.url == currentURL else { return }
            if !FileManager.default.fileExists(atPath: currentURL.path(percentEncoded: false)) {
                editLog.info("\(currentURL.lastPathComponent) was deleted; the document is now untitled", category: "Document")
                document.detachFromFile()
                NSApplication.shared.mainWindow?.representedURL = nil
                return
            }
        }

        if document.hasChanges {
            let alert = NSAlert()
            alert.messageText = "\(currentURL.lastPathComponent) changed on disk"
            alert.informativeText = "This document has unsaved changes. Reloading will discard them."
            alert.addButton(withTitle: "Reload from Disk")
            alert.addButton(withTitle: "Keep My Changes")
            alert.alertStyle = .warning
            guard alert.runModal() == .alertFirstButtonReturn else {
                editLog.info("\(currentURL.lastPathComponent) changed on disk; keeping unsaved changes", category: "Document")
                return
            }
        }
        editLog.info("\(currentURL.lastPathComponent) changed on disk; reloading", category: "Document")
        await openDocument(at: currentURL)
    }

    //MARK: Opening files

    /// The user identified the `url` of a document to open. It should just have one of the `DocumentType.exts()`,
    /// but if not, then let the user know and return.
    private func openDocument(at url: URL) async {
        // Single choke point for Open/Open Recent/onOpenURL/pendingURL-in-markupDidLoad --
        // any of those replace the document out from under a pending selection-restore
        // target, which would otherwise land on unrelated content once consumed.
        clearPendingSelectionRestoreState()
        overwriteConfirmed = false
        guard let docType = DocumentType.for(url: url) else {
            let supported = DocumentType.exts().joined(separator: ", ")
            let alert = NSAlert()
            alert.messageText = "Unsupported file type"
            alert.informativeText = "Only \(supported) documents can be opened."
            alert.runModal()
            return
        }
        
        let accessing = url.startAccessingSecurityScopedResource()
        defer { if accessing { url.stopAccessingSecurityScopedResource() } }

        grantParentAccessIfNeeded(for: url)
        editLog.info("Opening \(url.path())", category: "Document")
        
        // Open the specific kind of document
        do {
            switch docType {
            case .html:
                try openHtml(at: url)
            case .md:
                try await openMd(at: url)
            }
        } catch let error {
            showError(error.localizedDescription)
            // For open error, we need to make sure the user sees them, not just log.
            let alert = NSAlert(error: error)
            alert.runModal()
        }
    }
    
    /// Open an HTML file
    private func openHtml(at fileURL: URL) throws {
        guard let webView = MarkupEditor.selectedWebView else {
            throw MarkupDocumentError.noWebViewAvailable
        }
        let html = try document.openHtml(at: fileURL, baseUrl: webView.baseUrl)
        try setHTML(html)
        currentSource = html
        track(url: fileURL)
    }

    // Open a Markdown file
    private func openMd(at url: URL) async throws {
        guard let webView = MarkupEditor.selectedWebView else {
            throw MarkupDocumentError.noWebViewAvailable
        }
        let markdown: String
        do {
            markdown = try String(contentsOf: url, encoding: .utf8)
        } catch {
            throw MarkupDocumentError.couldNotReadFile("\(error.localizedDescription)")
        }
        let (html, metadata) = try await importMarkdown(markdown, in: webView)
        do {
            try document.openMd(at: url, baseUrl: webView.baseUrl, markdown: markdown, metadata: metadata)
        } catch {
            throw MarkupDocumentError.couldNotPrepareFile("\(error.localizedDescription)")
        }
        // No-op when this document has no frontmatter.
        try setHTML(document.seedMetadataBlock(in: html))
        currentSource = markdown
        track(url: url)
        await rebase(on: webView)
    }

    /// Records a source map for the document's base text on `webView`, the view that holds the document, and
    /// keeps the answer. Does nothing for a document with no base text.
    private func rebase(on webView: MarkupWKWebView) async {
        guard !document.isHTMLish, let baseText = document.baseText else { return }
        let result = await MarkupConverter.rebaseSourceDecoded(webView, baseText: baseText)
        // A new document or a newer base text may have arrived while the call ran.
        guard document.baseText == baseText else { return }
        document.applyRebase(tag: result.tag, frontMatter: result.frontMatter)
    }

    /// Open the welcome document bundled with the app as an untitled document, so saving it asks for a
    /// location instead of writing back to the bundle.
    private func openWelcomeDocument() async {
        guard let webView = MarkupEditor.selectedWebView,
              let url = Bundle.main.url(forResource: "welcome", withExtension: "md") else {
            showError("The welcome document could not be found.")
            return
        }
        clearPendingSelectionRestoreState()
        do {
            let markdown = try String(contentsOf: url, encoding: .utf8)
            let (html, metadata) = try await importMarkdown(markdown, in: webView)
            document.openUntitled(markdown: markdown, metadata: metadata)
            try setHTML(document.seedMetadataBlock(in: html))
            currentSource = markdown
            NSApplication.shared.mainWindow?.representedURL = nil
        } catch {
            showError("The welcome document could not be opened: \(error.localizedDescription)")
        }
    }

    /// Convert `markdown` to HTML with the editor's parser. Returns the HTML and the parsed frontmatter, and
    /// logs any warnings.
    private func importMarkdown(_ markdown: String, in webView: MarkupWKWebView) async throws -> (html: String, metadata: [MetadataTuple]) {
        let converted = try await MarkupConverter.importMarkdownDecoded(webView, content: markdown)
        var warnings = converted.warnings
        let metadata: [MetadataTuple]
        if let yamlString = converted.metadata {
            metadata = YAMLMetadata.parse(yamlString, warnings: &warnings)
        } else {
            metadata = []
        }
        editLog.warnings(warnings, context: "Importing Markdown", category: "Document")
        return (converted.result, metadata)
    }

    //MARK: Getting HTML and Markdown
    
    /// Return the HTML and/or Markdown that is currently showing in the view. If there are no errors encountered,
    /// then HTML will always be returned. Sometimes Markdown will also be returned because we already have it,
    /// and we want to avoid having to derive it from the HTML if possible.
    ///
    /// When showing source, the `currentSource` is modified while typing, so it is always the most up-to-date.
    /// It might hold HTML or Markdown, depending on the `document.documentType`. If Markdown, then we
    /// return both HTML obtained from `currentSource` as well as the Markdown. If HTML, then we return the
    /// HTML.
    ///
    /// When showing HTML (the MarkupWebView), the most up-to-date source is always found from the
    /// `webView` using `getHtml`. In that case, we return just the HTML, because we don't set the
    /// `currentSource` until we open the SourceView, because it may involve a conversion to Markdown,
    /// and we want to avoid that until we really need it.
    private func getCurrentContents() async -> (html: String?, markdown: String?) {
        var html: String? = nil
        var markdown: String? = nil
        guard let webView = MarkupEditor.selectedWebView else { return (html: html, markdown: markdown) }
        if sourceShowing {
            if document.isHTMLish {
                html = currentSource
            } else {
                markdown = currentSource
                do {
                    html = try await getHTML(from: currentSource)
                } catch is CancellationError {
                    // A cancelled conversion is not a failure to report.
                } catch {
                    // The converter's message can quote the document, so only the system log gets it.
                    errorLogger.error("HTML conversion failed: \(error.localizedDescription)")
                    editLog.warning("The HTML for the document could not be produced from its Markdown", category: "Document")
                }
            }
        } else if let htmlContents = await webView.getHtml() {
            html = htmlContents
            // Save must reflect the latest in-editor metadata edit even when the user never
            // visited the app's own Source view this session. No-op when no block is found.
            var metadataWarnings: [String] = []
            document.syncMetadata(fromHTML: htmlContents, warnings: &metadataWarnings)
            editLog.warnings(metadataWarnings, context: "Reading the document metadata", category: "Document")
            if !document.isHTMLish {
                do {
                    markdown = document.injectYAMLFrontMatter(into: try await getMarkdown(from: htmlContents, preserve: true), preserve: true)
                } catch is CancellationError {
                    // A cancelled conversion is not a failure to report.
                } catch {
                    errorLogger.error("Markdown conversion failed: \(error.localizedDescription)")
                    editLog.warning("The Markdown for the document could not be produced", category: "Document")
                }
            }
        }
        return (html: html, markdown: markdown)
    }

    /// Return Markdown that is exported from the editor. With `preserve`, blocks unchanged since the
    /// document's base text keep their original lines.
    func getMarkdown(from html: String, preserve: Bool = false) async throws -> String {
        guard let webView = MarkupEditor.selectedWebView else {
            throw MarkupDocumentError.noWebViewAvailable
        }
        let options = preserve ? MarkdownExportOptions.preserving(tag: document.sourceMapTag) : nil
        let converted = try await MarkupConverter.exportMarkdownDecoded(webView, content: html, options: options)
        editLog.warnings(converted.warnings, context: "Converting to Markdown", category: "Document")
        return converted.result
    }

    /// Return the HTML that is derived from the `markdown` string. `markdown` may itself carry
    /// "---\n...\n---\n" frontmatter, since the app's own Source view shows the complete
    /// document and the user may have edited that text directly -- importMarkdownDecoded strips
    /// it back out into `document.metadata` before the returned HTML is seeded from that value.
    func getHTML(from markdown: String) async throws -> String {
        guard let webView = MarkupEditor.selectedWebView else {
            throw MarkupDocumentError.noWebViewAvailable
        }
        let converted = try await MarkupConverter.importMarkdownDecoded(webView, content: markdown)
        var warnings = converted.warnings
        if let yamlString = converted.metadata {
            document.metadata = YAMLMetadata.parse(yamlString, warnings: &warnings)
        }
        editLog.warnings(warnings, context: "Converting from Markdown", category: "Document")
        return document.seedMetadataBlock(in: converted.result)
    }
    
    //MARK: Saving
    
    /// Handle saving of the current contents.
    ///
    /// The issue here is that we have 2 different types of documents we can be editing, and the save
    /// operation is specific to the `documentType`. The `document` can be out-of-sync with the
    /// current contents we are editing, as determined by whether `document.hasChanges`.
    private func handleSave(_ newURL: URL? = nil) async {
        guard document.hasChanges || newURL != nil else { return }   // newURL passed for saveAs
        guard let webView = MarkupEditor.selectedWebView else { return }
        let oldURL = document.url
        // If newURL is unspecified, then use oldURL if it exists, else get a new one from the user.
        document.url = newURL ?? oldURL ?? getSaveURL()
        guard let url = document.url else {
            document.url = oldURL
            return
        }
        // Only a plain Save writes over the template; Save As names another file.
        if newURL == nil, !overwriteConfirmed, MarkupDocument.isAppOwned(url) {
            guard await confirmTemplateOverwrite() else {
                document.url = oldURL
                return
            }
            overwriteConfirmed = true
        }
        let contents = await getCurrentContents()
        //TODO: Fix to get local images from the proper source
        let srcs = await webView.getLocalImages()
        let baseUrl = webView.baseUrl
        let scopedDestination = accessDestinationFolder(for: url, srcs: srcs)
        defer { scopedDestination?.stopAccessingSecurityScopedResource() }
        do {
            // Set right before the write that will trigger FileChangeWatcher's event for this
            // same url, so handleExternalFileChange() doesn't mistake this save for an
            // external change.
            ignoreNextExternalFileChange = true
            switch document.documentType {
            case .html:
                guard let html = contents.html else { throw MarkupDocumentError.noHTMLSource }
                try document.saveHtml(html: html, to: url, srcs: srcs, baseUrl: baseUrl)
            case .md:
                guard let markdown = contents.markdown else { throw MarkupDocumentError.noMarkdownSource }
                try document.saveMd(markdown: markdown, to: url, srcs: srcs, baseUrl: baseUrl)
            }
            track(url: url)
            // Lets the Templates section of the Tools tab show the changed template.
            if MarkupDocument.isAppOwned(url) { NotificationCenter.default.post(name: .templatesDidChange, object: nil) }
            // While the source view shows, the selected web view is the one that was replaced; the editor
            // that comes back rebases from markupDidLoad.
            if document.documentType == .md && !sourceShowing { await rebase(on: webView) }
        } catch {
            // The write may never have happened (e.g. noHTMLSource/noMarkdownSource thrown
            // before reaching it) -- clear the flag so a later external change to this url
            // isn't silently swallowed by a stale "ignore next" left over from here.
            ignoreNextExternalFileChange = false
            editLog.error("Error saving: \(error.localizedDescription)", category: "Document")
            document.url = oldURL
        }
    }
    
    /// Asks before a save replaces a template, as a sheet on the document window. Returns true to overwrite.
    private func confirmTemplateOverwrite() async -> Bool {
        let alert = NSAlert()
        alert.messageText = "Overwrite template?"
        alert.informativeText = "Saving replaces this template for every new document made from it. To keep the original, Cancel, then use File > Save as Template\u{2026} to add your changes as a new template."
        alert.alertStyle = .warning
        // The trailing button is added first. Neither button is the default, so Return does not overwrite.
        let overwrite = alert.addButton(withTitle: "Overwrite")
        overwrite.hasDestructiveAction = true
        overwrite.keyEquivalent = ""
        alert.addButton(withTitle: "Cancel")
        guard let window = MarkupEditor.selectedWebView?.window else { return alert.runModal() == .alertFirstButtonReturn }
        return await alert.beginSheetModal(for: window) == .alertFirstButtonReturn
    }

    /// Starts access to the folder `url` is saved into when local images must be copied beside it. The save
    /// panel grants only the file, so a folder with no stored bookmark is requested first. Returns the
    /// scoped folder for the caller to stop accessing, or nil when nothing needs copying or access was
    /// not granted.
    private func accessDestinationFolder(for url: URL, srcs: [String]) -> URL? {
        guard document.needsDestinationGrant(for: url, srcs: srcs) else {
            return document.resolveParentDirBookmark(for: url).flatMap {
                $0.startAccessingSecurityScopedResource() ? $0 : nil
            }
        }
        let dirPanel = NSOpenPanel()
        dirPanel.canChooseFiles = false
        dirPanel.canChooseDirectories = true
        dirPanel.directoryURL = url.deletingLastPathComponent()
        dirPanel.prompt = "Grant Access"
        dirPanel.message = "This document uses local images. Grant write access to the folder you are saving into so they can be copied beside it."
        if dirPanel.runModal() == .OK, let dirURL = dirPanel.url {
            document.storeParentDirBookmark(for: url, using: dirURL)
        }
        return document.resolveParentDirBookmark(for: url).flatMap {
            $0.startAccessingSecurityScopedResource() ? $0 : nil
        }
    }

    /// The save panel's accessory for the HTML export: `checkbox` with a line explaining the default, padded
    /// so it does not sit against the panel's edges.
    private static func embedImagesAccessory(_ checkbox: NSButton) -> NSView {
        let note = NSTextField(labelWithString: "Unchecked, images stay as links, so keep the HTML and image locations consistent.")
        note.font = .systemFont(ofSize: NSFont.smallSystemFontSize)
        note.textColor = .secondaryLabelColor
        let stack = NSStackView(views: [checkbox, note])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 4
        stack.edgeInsets = NSEdgeInsets(top: 14, left: 20, bottom: 14, right: 20)
        stack.frame.size = stack.fittingSize
        return stack
    }

    /// Opens the dialog for the chosen Shortcut called `name`. The Shortcut gets no input and decides for
    /// itself whether the document is usable; nothing is saved. The run goes on if the dialog is closed.
    private func handleRunShortcut(_ name: String) {
        // The menu disables its items while a run goes on, but only after a main-actor hop; a click in that
        // gap must not replace a dialog whose run is still going, since its buttons would be lost.
        guard runDialog == nil, !ShortcutRunStore.shared.isBusy else { return }
        let path = document.url?.path(percentEncoded: false)
        runDialog = RunShortcutModel(shortcut: name, documentName: document.url?.lastPathComponent, hasUnsavedChanges: document.hasChanges) {
            await ShortcutRunner().runShortcut(named: $0, documentPath: path)
        }
    }

    private func handleExport(plugin: Plugin) async {
        guard let ext = plugin.ext else {
            let alert = NSAlert()
            alert.messageText = "Cannot export"
            alert.informativeText = "Plugin '\(plugin.name)' has no file extension specified."
            alert.runModal()
            return
        }
        guard let webView = MarkupEditor.selectedWebView else {
            let alert = NSAlert()
            alert.messageText = "Cannot export"
            alert.informativeText = "No web view is available."
            alert.runModal()
            return
        }
        // The HTML export links local images unless the user asks to embed them, which the panel offers
        // only when the document has some.
        let builtIn = ExporterManager.builtIn(plugin)
        let localImages = builtIn == .html || builtIn == .htmlPage ? await webView.getLocalImages() : []
        let panel = NSSavePanel()
        let embedImages = NSButton(checkboxWithTitle: "Embed local images", target: nil, action: nil)
        // A page is opened from wherever it is saved, so it starts with its images embedded.
        embedImages.state = builtIn == .htmlPage ? .on : .off
        if !localImages.isEmpty { panel.accessoryView = Self.embedImagesAccessory(embedImages) }
        let baseName = document.url?.deletingPathExtension().lastPathComponent ?? "Untitled"
        panel.nameFieldStringValue = ext.isEmpty ? baseName : "\(baseName).\(ext)"
        panel.allowedContentTypes = UTType(filenameExtension: ext).map { [$0] } ?? []
        guard panel.runModal() == .OK, let url = panel.url else { return }

        do {
            // A built-in exporter is distinguished from a user-installed plugin by having no
            // filename -- ExporterManager.add always sets one, so a user-installed plugin
            // literally named "PDF" still routes through the generic path below rather than
            // being shadowed by this special case.
            switch builtIn {
            case .pdf:
                let data = try await webView.exportPDF()
                try data.write(to: url)
                editLog.info("PDF exported to: \(url.path)", category: "Export")
            case .html, .htmlPage:
                guard let editorHtml = await webView.getHtml() else { throw MarkupDocumentError.noHTMLSource }
                var html = await webView.tightenHtml(editorHtml) ?? editorHtml
                if builtIn == .htmlPage {
                    html = await webView.exposePreamble(html) ?? html
                    html = await webView.embedDiagrams(html) ?? html
                }
                let css = builtIn == .htmlPage ? await webView.pageCss() : nil
                if builtIn == .htmlPage, css == nil { throw MarkupDocumentError.noEditorStyles }
                try document.exportHtml(html: html, to: url, srcs: localImages, baseUrl: webView.baseUrl, embedImages: embedImages.state == .on, css: css)
                editLog.info("\(plugin.name) exported to: \(url.path)", category: "Export")
            case nil:
                let exportStart = Date()
                let (outputData, warnings) = try await MarkupConverter.runExporterDecoded(webView, name: plugin.name)
                let exportElapsed = Date().timeIntervalSince(exportStart)
                editLog.warnings(warnings, context: "Exporting with \(plugin.name)", category: "Export")
                try outputData.write(to: url)
                editLog.info("\(plugin.name) exported to: \(url.path(percentEncoded: false)), \(outputData.count) bytes, \(String(format: "%.2f", exportElapsed))s", category: "Export")
            }
        } catch {
            // Export errors, like open errors, need to be visible to the user, not just logged.
            showError(error.localizedDescription)
            let alert = NSAlert(error: error)
            alert.runModal()
        }
    }

    /// Identify a new URL to save the current document as
    private func handleSaveAs() async {
        if let url = getSaveURL() {
            await handleSave(url)
        }
    }

    /// Prompt for a file to save to and return the URL if it is a support DocumentType
    private func getSaveURL() -> URL? {
        let panel = NSSavePanel()
        // The current document type comes first, so a name with no extension gets that type's extension.
        let types = ([document.documentType] + DocumentType.allCases.filter { $0 != document.documentType })
            .compactMap { UTType(filenameExtension: $0.ext()) }
        panel.allowedContentTypes = types
        panel.nameFieldStringValue = document.url?.lastPathComponent ?? "Untitled"
        guard panel.runModal() == .OK, let url = panel.url else {
            return nil
        }
        guard DocumentType.for(url: url) != nil else {
            editLog.error("Invalid save path: \(url.path(percentEncoded: false))", category: "Document")
            return nil
        }
        return url
    }

}

extension MarkupDocumentView: MarkupDelegate {

    func markupCanDrop(_ view: MarkupWKWebView, fileURL: URL) -> Bool {
        DropRoute.for(fileURL) != .unsupported
    }

    func markupDrop(_ view: MarkupWKWebView, fileURL: URL, at point: CGPoint) -> Bool {
        switch DropRoute.for(fileURL) {
        case .document:
            Task {
                guard await checkSave() else { return }
                await openDocument(at: fileURL)
            }
            return true
        case .image:
            view.moveSelection(toPoint: point) { moved in
                // A drop that is not over the document would otherwise replace whatever is selected.
                guard moved else { return }
                let accessing = fileURL.startAccessingSecurityScopedResource()
                defer { if accessing { fileURL.stopAccessingSecurityScopedResource() } }
                markupImageToAdd(view, url: fileURL)
            }
            return true
        case .unsupported:
            return false
        }
    }

    func markupDidLoad(_ view: MarkupWKWebView, handler: (()->Void)?) {
        Task { await AppControl.shared.refreshPendingSuggestions(in: view) }
        MarkupEditor.selectedWebView = view
        view.setToolbarVisible(!AppConfig.shared.isHidden())
        view.applyColumnWidth()
        view.applyContinuousSpellChecking(AppConfig.shared.spellcheck)
        view.preventCodeCorrection()
        AppDelegate.shared?.receiveContextTargets(from: view)
        // Consumed here even when a Finder open wins, so it can't carry over to a later window.
        let showWelcomeDocument = AppDelegate.consumePendingWelcomeDocument()
        let pendingURL = AppDelegate.consumePendingURL()
        // Opening a file or the welcome document sets the base text itself; any other new view holds the
        // document that is already loaded, so its source map is recorded here.
        if pendingURL == nil && !showWelcomeDocument {
            if !document.isHTMLish { view.enableTaskLists() }
            Task { await rebase(on: view) }
            if !suggestionsToRestore.isEmpty {
                let saved = suggestionsToRestore
                suggestionsToRestore = []
                Task { await restoreSuggestions(saved, in: view) }
            }
        }
        if let url = pendingURL {
            // A freshly-opened document invalidates any stale restore target left over
            // from whatever toggle/document preceded it.
            pendingBlockIndex = nil
            Task {
                await openDocument(at: url)
                handler?()
            }
        } else if showWelcomeDocument {
            pendingBlockIndex = nil
            Task {
                await openWelcomeDocument()
                handler?()
            }
        } else if let blockIndex = pendingBlockIndex {
            pendingBlockIndex = nil // consumed exactly once
            // handler?() runs the package's own focus/placement first (loadInitialHtml
            // -> becomeFirstResponderIfReady() -> focus { setSelection() }); selectBlockIndex
            // is dispatched after. Existing pendingURL behavior above is untouched; this is
            // an added `else if`, never reached when a pendingURL is also present.
            //
            // This restore is not protected by JS-call submission order. In
            // MarkupWKWebView.swift, becomeFirstResponderIfReady() calls
            // focus { self.setSelection() }; focus()'s own executeJavaScript("MU.focus()")
            // completion -- an async WebKit IPC round trip -- is what invokes setSelection(),
            // which then calls getSelectionState (a second async round trip) and, only if
            // that reports an invalid selection, calls resetSelection() ("reset the
            // selection to the beginning of the document") -- the actual competing write.
            // That path needs two completed WebKit round trips before it can even be
            // dispatched, all after handler?() has already returned here.
            //
            // What actually protects the restore: `Task { await view.selectBlockIndex(...) }`
            // resumes at the next main-actor turn -- a fast, in-process hop with no IPC wait
            // -- so its own executeJavaScript("MU.selectBlockIndex(...)") call reaches
            // WebKit and executes well before resetSelection()'s two-round-trip path could
            // even be enqueued. This is a latency race (microseconds vs. milliseconds), not
            // a call-ordering guarantee -- it holds given typical relative timings, but a
            // future change to MarkupWKWebView.swift's dispatch structure or WebKit's own
            // IPC timing could shift the balance. Verify the restored selection is actually
            // visible/correct in the running app rather than trusting this reasoning alone.
            handler?()
            Task {
                await view.selectBlockIndex(blockIndex)
            }
        }
    }

    func markupInput(_ view: MarkupWKWebView) {
        document.hasChanges = true
        Task { await AppControl.shared.refreshPendingSuggestions(ifPending: true) }
        Task { @MainActor in
            let selectionState = await view.getSelectionState()
            MarkupEditor.selectionState.reset(from: selectionState)
        }
    }

    func markupWillOpenContextMenu(_ view: MarkupWKWebView, menu: NSMenu, event: NSEvent) {
        AppDelegate.shared?.customizeContextMenu(menu, in: view)
    }

    /// Rejecting or navigating suggestions from their widgets changes no text, so a selection change is when to look again.
    func markupSelectionChanged(_ view: MarkupWKWebView) {
        AppDelegate.shared?.refreshContextMenu()
        Task { await AppControl.shared.refreshPendingSuggestions(ifPending: true) }
    }

    /// Another editor taking focus can hold a different set of suggestions.
    func markupTookFocus(_ view: MarkupWKWebView) {
        Task { await AppControl.shared.refreshPendingSuggestions() }
    }

    /// In the macOS version, which uses the markupeditor-base toolbar, pressing the Select... button in the insert
    /// image dialog calls back to the messageHandler (i.e., the MarkupCoordinator) with `selectImage`, which
    /// in turn invokes the delegate's `markupSelectImage` method. We trigger the dialog by toggling the
    /// value of   selectImage .
    func markupSelectImage(_ view: MarkupWKWebView?) {
        selectImage.value.toggle()
    }
    
    func markupInsertLink(_ view: MarkupWKWebView?) {
        view?.getSelectionState { selectionState in
            popupAnchor = PopoverAttachmentAnchor.rect(.rect(selectionState.sourceRect ?? CGRect.zero))
            showLinkDialog = true
        }
    }
    
    func markupInsertImage(_ view: MarkupWKWebView?) {
        view?.getSelectionState { selectionState in
            popupAnchor = PopoverAttachmentAnchor.rect(.rect(selectionState.sourceRect ?? CGRect.zero))
            showImageDialog = true
        }
    }

    /// Already in a table: show TableEditView (Add/Delete) instead of TableInsertView,
    /// which only ever creates a new table. Both are popovers sharing the same popupAnchor
    /// positioning, so the two flows feel consistent regardless of which one comes up.
    func markupInsertTable(_ view: MarkupWKWebView?) {
        view?.getSelectionState { selectionState in
            popupAnchor = PopoverAttachmentAnchor.rect(.rect(selectionState.sourceRect ?? CGRect.zero))
            if selectionState.isInTable {
                showTableEditDialog = true
            } else {
                showTableDialog = true
            }
        }
    }

    /// Override the default open-externally behavior to skip a same-page fragment href like
    /// "#introduction" (inserted via the heading-link picker in LinkInsertView). The browser has
    /// already navigated to it in-page via native anchor handling on this same click, so there's
    /// nothing external to open -- and NSWorkspace can't open a schemeless URL anyway (error -50).
    /// The "#..." convention is specific to how this app represents internal links in Markdown, so
    /// this stays app-side rather than in MarkupEditor's own default MarkupDelegate implementation.
    func markupLinkSelected(_ view: MarkupWKWebView?, selectionState: SelectionState) {
        // A link to another Markdown page opens in the editor, never in a browser. A plain click only
        // places the cursor in the link, so the page opens on Option-click.
        if let href = selectionState.href, let documentURL = document.url,
           let page = LinkTarget.resolve(href: href, from: documentURL) {
            if NSEvent.modifierFlags.contains(.option) {
                Task { await openLinkedPage(page, from: documentURL) }
            }
            return
        }
        guard
            let href = selectionState.href,
            !href.hasPrefix("#"),
            let url = URL(string: href),
            URLHelper.canOpen(url) else { return }
        URLHelper.open(url)
    }

    /// Opens the page a relative link names in the editor, after the same unsaved-changes check as Open.
    /// Access to the page's folder is asked for first, so cancelling that leaves the document as it is.
    private func openLinkedPage(_ page: URL, from documentURL: URL) async {
        guard grantAccess(to: page, near: documentURL) else { return }
        guard FileManager.default.fileExists(atPath: page.path(percentEncoded: false)) else {
            reportFailure("The linked page could not be found.", detail: page.path(percentEncoded: false))
            return
        }
        guard await checkSave() else { return }
        await openDocument(at: page)
    }

    /// True when the app can read `page`: it is in a folder already granted, or the user grants one that holds
    /// it. The panel starts at the folder that holds both `page` and the open document, and the choice is
    /// remembered. Access is left open so the page can be saved after it is opened.
    private func grantAccess(to page: URL, near documentURL: URL) -> Bool {
        if MarkupDocument.isAppOwned(page) { return true }
        let grants = GrantedFolders()
        if let granted = grants.covering(page) {
            _ = granted.startAccessingSecurityScopedResource()
            return true
        }
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = false
        panel.directoryURL = LinkTarget.commonFolder(of: documentURL, and: page)
        panel.prompt = "Allow"
        panel.message = "MarkupEditor needs access to the folder that holds the linked page. Pages in this folder and below will then open without asking."
        guard panel.runModal() == .OK, let folder = panel.url else { return false }
        guard PathContainment.isInside(page, of: folder) else {
            reportFailure("That folder does not hold the linked page.", detail: page.path(percentEncoded: false))
            return false
        }
        grants.add(folder)
        _ = folder.startAccessingSecurityScopedResource()
        return true
    }

    func markupPluginsDidLoad(_ view: MarkupWKWebView, plugins: [[String: String]]) {
        AppDelegate.shared?.populateExportMenu()
        // The editor runs a plugin by exact registered name, so a difference from Settings is a
        // plugin that will fail to run. Logged rather than shown: nothing has been asked yet.
        let problems = PluginReconciliation.problems(
            recordedExporters: AppConfig.shared.exporters,
            recordedCodeViews: AppConfig.shared.codeViews,
            registered: plugins
        )
        // An editor created while plugins were still being installed, as the Welcome does on the first launch, lacks
        // the later ones. Reload it once with the current list before treating that as a fault.
        let isMissingPlugin = problems.contains { if case .notRegistered = $0 { true } else { false } }
        if isMissingPlugin, pluginReloadVersion != configVersion {
            pluginReloadVersion = configVersion
            markupConfiguration.pluginFiles = AppConfig.shared.pluginFilenames()
            reloadEditorForConfigChange()
            return
        }
        for problem in problems {
            editLog.warning("Plugin registration: \(problem.description)", category: "Plugin", once: problem.logKey)
        }
    }

    /// An error occurred on the JavaScript side (internal MUErrors, or a plugin using
    /// MU.reportError, e.g. markupeditor-mermaid on a failed diagram render). When
    /// `alert` is true, route it through the same info-view log Swift-originated
    /// errors already use, so the user sees it. When false, log only -- the caller
    /// is telling us this isn't something the user needs surfaced.
    func markupError(code: String, message: String, info: String?, alert: Bool) {
        guard alert else {
            errorLogger.error("Error \(code): \(message)")
            if let info { errorLogger.info("\(info)") }
            return
        }
        showError("Error \(code): \(message)")
    }

}

#Preview {
    MarkupDocumentView()
        .environment(EditLog())
}

extension MarkupWKWebView {

    /// Set the CSS variables that markupeditor-app.css uses for the width of the centered text column
    /// and the smallest margin beside it.
    func applyColumnWidth() {
        let style = "document.documentElement.style"
        evaluateJavaScript("\(style).setProperty('--column-width', '\(AppConfig.shared.columnWidth)px'); \(style).setProperty('--column-margin', '\(AppConfig.columnMargin)px')")
    }
}
