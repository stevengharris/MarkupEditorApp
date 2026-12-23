//
//  AppDelegate.swift
//  MarkupEditorApp
//
//  Created by Steven Harris on 4/17/26.
//

import AppKit
internal import UniformTypeIdentifiers
import MarkupEditor
import MarkupEditorAppLib
import SwiftUI

class AppDelegate: NSObject, NSApplicationDelegate, NSMenuItemValidation {

    var keymap: KeymapConfig?
    /// Whether assistants are on, whether the source view is showing, how many suggestions are pending in the
    /// selected editor, and whether the selection is exactly one of them. A property so tests can supply them.
    var suggestionsState: () -> (enabled: Bool, sourceShowing: Bool, pending: Int, selected: Bool) = {
        (enabled: AppControl.shared.isEnabled, sourceShowing: AppControl.shared.sourceShowing,
         pending: AppControl.shared.pendingSuggestions, selected: AppControl.shared.suggestionSelected)
    }
    /// The JavaScript of the Edit > Suggestions commands.
    private static let suggestionCommands: Set<String> = [
        "MU.nextSuggestion()", "MU.previousSuggestion()",
        "MU.acceptAndNextSuggestion()", "MU.acceptAndPreviousSuggestion()",
        "MU.rejectAndNextSuggestion()", "MU.rejectAndPreviousSuggestion()",
        "MU.acceptAllSuggestions()", "MU.rejectAllSuggestions()",
    ]
    /// The commands that act on the selected suggestion, so need the selection to be on one.
    private static let selectedSuggestionCommands: Set<String> = [
        "MU.acceptAndNextSuggestion()", "MU.acceptAndPreviousSuggestion()",
        "MU.rejectAndNextSuggestion()", "MU.rejectAndPreviousSuggestion()",
    ]
    var openRecentMenu = NSMenu(title: "Open Recent")
    /// Direct accessor for the running AppDelegate instance, set in applicationWillFinishLaunching.
    /// `NSApplication.shared.delegate as? AppDelegate` is the more usual way to reach it, and works
    /// at most call sites in this file, but was observed returning nil from inside an async WKWebView
    /// JS-bridge completion callback -- this sidesteps that unreliability rather than depending on it.
    static weak var shared: AppDelegate?
    static var pendingFinderURL: URL?
    static var docIcon: NSImage?
    /// Set by handleQuit after the user confirms quit via the window-close path,
    /// so applicationShouldTerminate skips the second check.
    static var skipTerminateCheck = false
    /// Set by applicationShouldTerminate when it returns .terminateLater (Cmd+Q path),
    /// so handleQuit knows to call NSApp.reply instead of NSApp.terminate.
    static var isRespondingToTerminateQuery = false

    /// Answers the pending terminate query, if `applicationShouldTerminate` left one, with `proceed`, so a
    /// cancelled quit lets AppKit stop waiting. Returns whether there was a query to answer.
    @discardableResult
    static func answerTerminateQuery(proceed: Bool, reply: (Bool) -> Void = { NSApp.reply(toApplicationShouldTerminate: $0) }) -> Bool {
        guard isRespondingToTerminateQuery else { return false }
        isRespondingToTerminateQuery = false
        reply(proceed)
        return true
    }

    /// Submenu under File > Export, populated by populateExportMenu(_:).
    var exportSubmenu = NSMenu(title: "Export")

    /// Submenu under File > Run Shortcut, populated by populateShortcutsMenu().
    var shortcutsSubmenu = NSMenu(title: "Run Shortcut")
    var shortcuts = ShortcutsModel.shared
    var shortcutRuns = ShortcutRunStore.shared
    /// Where Run Shortcut is posted for the document view. A property so tests can keep it from the running app.
    var notificationCenter = NotificationCenter.default
    /// What Paste and Paste and Match Style read. A property so tests can keep it from the user's clipboard.
    var pasteboard = NSPasteboard.general

    /// The context menu last shown for the editor.
    weak var contextMenu: NSMenu?
    /// What the editor reports was right-clicked, for its context menu.
    let contextTargets = ContextTargetReceiver()
    private var actionsObserver: Task<Void, Never>?
    private var activeObserver: Task<Void, Never>?

    /// The `id` passed to the app's single `MarkupEditorView`/`MarkupWKWebView` instance,
    /// and therefore the subdirectory name its runtime cache directory resolves to.
    static let webViewId = "Document"

    /// The runtime cache directory the app's `MarkupWKWebView` instance resolves to, computed
    /// independently of any live instance so callers can rely on it before one exists.
    static var webViewCacheDir: URL {
        FileManager.default
            .urls(for: .cachesDirectory, in: .userDomainMask)[0]
            .appendingPathComponent(webViewId)
    }

    static func consumePendingURL() -> URL? {
        guard let url = pendingFinderURL else { return nil }
        pendingFinderURL = nil
        return url
    }

    /// Set when the Welcome finishes, so the document window that opens next loads the bundled welcome document.
    static var pendingWelcomeDocument = false

    static func consumePendingWelcomeDocument() -> Bool {
        let pending = pendingWelcomeDocument
        pendingWelcomeDocument = false
        return pending
    }

    /// Quit the app when the window is closed. Without this, SwiftUI keeps the
    /// process alive and `applicationDidFinishLaunching` won't fire on the next
    /// Xcode run, which prevents the custom menu from being rebuilt.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    /// What closing a window does. The document window is the app's only document, so closing it
    /// quits after the unsaved-changes check.
    enum WindowCloseAction: Equatable {
        case quitAfterSaveCheck
        case closeNow
    }

    static func closeAction(forWindowIdentifier identifier: String?, skipTerminateCheck: Bool) -> WindowCloseAction {
        identifier == MarkupEditorApp.mainWindowID && !skipTerminateCheck ? .quitAfterSaveCheck : .closeNow
    }

    /// Target of the document window's close button and File > Close. SwiftUI must keep its own
    /// window delegate to route a Finder open to the existing window, so close is intercepted here
    /// instead of through `windowShouldClose`.
    @objc func closeWindow(_ sender: Any?) {
        let window = (sender as? NSButton)?.window ?? NSApp.keyWindow
        switch Self.closeAction(forWindowIdentifier: window?.identifier?.rawValue, skipTerminateCheck: Self.skipTerminateCheck) {
        case .quitAfterSaveCheck:
            NotificationCenter.default.post(name: .menuQuitApplication, object: nil)
        case .closeNow:
            window?.close()
        }
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if AppDelegate.skipTerminateCheck {
            AppDelegate.skipTerminateCheck = false
            return .terminateNow
        }
        AppDelegate.isRespondingToTerminateQuery = true
        NotificationCenter.default.post(name: .menuQuitApplication, object: nil)
        return .terminateLater
    }

    func applicationWillFinishLaunching(_ notification: Notification) {
        Self.shared = self
        NSWindow.allowsAutomaticWindowTabbing = false
        keymap = KeymapConfig.fromDefaults()         // Use app's keymapconfig.json
        if let bundleURL = Bundle.main.url(forResource: "markupeditor-icon", withExtension: "icns") {
            Self.docIcon = NSImage(byReferencing: bundleURL)
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        Task { [weak self] in
            for await _ in NotificationCenter.default.notifications(named: .keymapDidChange) {
                self?.applyKeymap(KeymapConfig.fromDefaults())
            }
        }
        // Rebuild and reassign the full menu after SwiftUI has finished its
        // mutation pass. A fresh NSMenu is required because SwiftUI removed
        // items from the original — those NSMenuItems can't simply be re-added
        // since their parent reference was cleared during removal.
        // Defer to the next run loop iteration so SwiftUI's window setup is
        // fully complete before we replace the menu.
        Task { @MainActor [self] in
            NSApplication.shared.mainMenu = buildMenu()
            populateExportMenu()
            populateShortcutsMenu()
            observeShortcuts()
            let documentWindow = NSApp.windows.first { $0.identifier?.rawValue == MarkupEditorApp.mainWindowID }
            if let button = (documentWindow ?? NSApplication.shared.mainWindow)?.standardWindowButton(.closeButton) {
                button.target = self
                button.action = #selector(closeWindow(_:))
            }
            // SwiftUI's internal AppDelegate runs makeMainMenu whenever the scene
            // graph changes phase (background ↔ active, environment changes, etc.).
            // It strips every item from NSApplication.shared.mainMenu and replaces
            // it with its own 5-item default. This observer detects that stripping
            // and rebuilds our custom menu. The rebuild is deferred one run-loop
            // iteration so SwiftUI finishes all its removeItemAtIndex calls before
            // we replace the menu object — SwiftUI removes all items synchronously,
            // then our single async rebuild fires.
            NotificationCenter.default.addObserver(
                forName: NSMenu.didRemoveItemNotification,
                object: nil,
                queue: .main
            ) { [weak self] notification in
                // addObserver's `using` closure is typed `@Sendable`, so the compiler can't see
                // that `queue: .main` guarantees this runs on the main actor. assumeIsolated
                // asserts that guarantee; nonisolated(unsafe) is safe here for the same reason.
                nonisolated(unsafe) let notification = notification
                MainActor.assumeIsolated {
                    guard let self, let menu = notification.object as? NSMenu else { return }
                    guard menu === NSApplication.shared.mainMenu else { return }
                    // Only rebuild when the menu is fully empty. SwiftUI also runs
                    // partial pruning passes (PruneTrivialFileMenu, PruneTrivialEditMenu)
                    // on any menu we set, which would re-trigger this observer and create
                    // an infinite rebuild loop if we reacted to every removal.
                    guard menu.numberOfItems == 0 else { return }
                    Task { @MainActor in
                        NSApplication.shared.mainMenu = self.buildMenu()
                        self.populateExportMenu()
                        self.populateShortcutsMenu()
                    }
                }
            }
        }
    }


    func applicationDidBecomeActive(_ notification: Notification) {
        // SwiftUI can strip the main menu while the app is in the background
        // (via scenesDidChange → makeMainMenu), before applicationDidBecomeActive
        // fires. The didRemoveItemNotification observer only catches in-foreground
        // stripping; rebuilding here covers the background case.
        // Guard against rebuilding when the menu is already correct — without this,
        // the first-launch activation races with applicationDidFinishLaunching's
        // deferred buildMenu() call and both try to attach the same submenu objects.
        // SwiftUI's stripped menu has 5 items; our custom menu has 7+ items.
        guard (NSApp.mainMenu?.numberOfItems ?? 0) < 6 else { return }
        NSApplication.shared.mainMenu = buildMenu()
        populateExportMenu()
        populateShortcutsMenu()
    }

    // MARK: - File menu actions
    //
    // Menu items post notifications that MarkupDocumentView handles, so the view
    // owns document state (hasChanges, currentFileURL) and file I/O logic.

    @objc private func newDocument(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuNewDocument, object: nil)
    }

    @objc private func newFromTemplate(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuNewFromTemplate, object: nil)
    }

    @objc private func saveAsTemplate(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuSaveAsTemplate, object: nil)
    }

    /// Reveals the open document's file in Finder.
    @objc private func showInFinder(_ sender: Any?) {
        guard let url = AppControl.shared.document?.url else { return }
        NSWorkspace.shared.activateFileViewerSelecting([url])
    }

    @objc private func openDocument(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuOpenDocument, object: nil)
    }

    @objc private func saveDocument(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuSaveDocument, object: nil)
    }

    @objc private func saveAsDocument(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuSaveAsDocument, object: nil)
    }

    @objc private func toggleSource(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuToggleSource, object: nil)
    }

    @objc private func toggleToolbar(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuToggleToolbar, object: nil)
    }

    @objc private func toggleSidePanel(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuToggleSidePanel, object: nil)
    }

    @objc private func showSettings(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuShowSettings, object: nil)
    }

    @objc private func showKeyboardShortcuts(_ sender: Any?) {
        UserDefaults.standard.set(SettingsView.Pane.keymap.rawValue, forKey: SettingsView.selectedTabKey)
        NotificationCenter.default.post(name: .menuShowSettings, object: nil)
    }

    @objc private func showAboutPanel(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuShowAbout, object: nil)
    }

    @objc func openRecentDocument(_ sender: NSMenuItem) {
        guard let url = sender.representedObject as? URL else { return }
        NotificationCenter.default.post(name: .menuOpenRecentDocument, object: url)
    }

    @objc func clearRecentDocuments(_ sender: Any?) {
        NSDocumentController.shared.clearRecentDocuments(nil)
    }

#if DEBUG
    @objc private func clearUserDefaults(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuClearUserDefaults, object: nil)
    }
    
    @objc private func clearCacheDir(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuClearCacheDir, object: nil)
    }
    
    @objc private func resetWelcome(_ sender: Any?) {
        NotificationCenter.default.post(name: .resetWelcome, object: nil)
    }

    @objc private func forgetLastRunBuild(_ sender: Any?) {
        NotificationCenter.default.post(name: .menuForgetLastRunBuild, object: nil)
    }

    @objc private func toggleRelease(_ sender: Any?) {
        let defaults = UserDefaults.standard
        defaults.set(!defaults.bool(forKey: MarkupEditorApp.treatAsReleaseKey), forKey: MarkupEditorApp.treatAsReleaseKey)
    }
#endif

    /// Fills Export and Import submenus from the plugin manifest.
    ///
    /// Safe to call multiple times — existing items are replaced on each call.
    /// Each Export item posts `.menuExport` along with the `Plugin` under "plugin" in `userInfo`.
    /// - Parameter menu: The menu to fill, the File menu's Export submenu unless given.
    public func populateExportMenu(_ menu: NSMenu? = nil) {
        let menu = menu ?? exportSubmenu
        menu.removeAllItems()
        for entry in ExporterManager.menuLayout(for: AppConfig.shared.exporters) {
            guard let exporter = entry else {
                menu.addItem(.separator())
                continue
            }
            let exportItem = NSMenuItem(title: exporter.name, action: #selector(exportAction(_:)), keyEquivalent: "")
            exportItem.target = self
            exportItem.representedObject = exporter
            menu.addItem(exportItem)
        }
    }

    @objc private func exportAction(_ sender: NSMenuItem) {
        guard let plugin = sender.representedObject as? Plugin else { return }
        NotificationCenter.default.post(
            name: .menuExport,
            object: nil,
            userInfo: ["plugin": plugin]
        )
    }

    /// Fills the Run Shortcut submenu from the chosen Shortcuts, in the order chosen. One that is running
    /// shows "(running)", and every item is disabled while one runs, since Shortcuts drops the results of a
    /// run when another starts. One that is no longer in the Shortcuts library is disabled too. Safe to
    /// call repeatedly.
    /// - Parameter menu: The menu to fill, the File menu's Run Shortcut submenu unless given.
    func populateShortcutsMenu(_ menu: NSMenu? = nil) {
        let menu = menu ?? shortcutsSubmenu
        menu.removeAllItems()
        menu.autoenablesItems = false
        guard !shortcuts.chosen.isEmpty else {
            let none = NSMenuItem(title: "No Shortcuts", action: nil, keyEquivalent: "")
            none.isEnabled = false
            menu.addItem(none)
            return
        }
        for name in shortcuts.chosen {
            let running = shortcutRuns.isRunning(name)
            let missing = shortcuts.isMissing(name)
            let title = running ? "\(name) (running)" : (missing ? "\(name) (not found)" : name)
            let item = NSMenuItem(title: title, action: #selector(runShortcutItem(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = name
            item.isEnabled = !shortcutRuns.isBusy && !missing
            menu.addItem(item)
        }
    }

    /// Keeps the Run Shortcut submenu current: refreshes when the chosen Shortcuts change, when one starts
    /// or stops running, and when the app becomes active, which also rereads the Shortcuts library.
    func observeShortcuts() {
        actionsObserver?.cancel()
        actionsObserver = Task { [weak self] in
            for await _ in NotificationCenter.default.notifications(named: .chosenShortcutsDidChange) {
                self?.shortcuts.reloadChosen()
                self?.populateShortcutsMenu()
            }
        }
        activeObserver?.cancel()
        activeObserver = Task { [weak self] in
            for await _ in NotificationCenter.default.notifications(named: NSApplication.didBecomeActiveNotification) {
                await self?.refreshShortcuts()
            }
        }
        trackRunningShortcuts()
        Task { await refreshShortcuts() }
    }

    private func refreshShortcuts() async {
        await shortcuts.reloadLibrary()
        populateShortcutsMenu()
    }

    private func trackRunningShortcuts() {
        withObservationTracking {
            _ = shortcutRuns.runningNames
        } onChange: { [weak self] in
            Task { @MainActor in
                self?.populateShortcutsMenu()
                self?.trackRunningShortcuts()
            }
        }
    }

    @objc private func runShortcutItem(_ sender: NSMenuItem) {
        guard let name = sender.representedObject as? String else { return }
        notificationCenter.post(name: .menuRunShortcut, object: nil, userInfo: ["name": name])
    }

    func buildMenu() -> NSMenu {
        // Reset all instance-var submenus on every call so they can be
        // re-attached to fresh NSMenuItems. NSMenu throws "already a submenu
        // of some menu" if the same NSMenu object is set as a submenu a second
        // time without being detached first.
        openRecentMenu = NSMenu(title: "Open Recent")
        exportSubmenu = NSMenu(title: "Export")
        shortcutsSubmenu = NSMenu(title: "Run Shortcut")

        let mainMenu = NSMenu()

        // Standard app menu
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        let appName = ProcessInfo.processInfo.processName
        appMenu.addItem(NSMenuItem(title: "About \(appName)", action: #selector(showAboutPanel(_:)), keyEquivalent: ""))
        appMenu.addItem(.separator())
        let servicesItem = NSMenuItem(title: "Services", action: nil, keyEquivalent: "")
        servicesItem.submenu = NSMenu(title: "Services")
        NSApp.servicesMenu = servicesItem.submenu
        appMenu.addItem(servicesItem)
        appMenu.addItem(.separator())
        appMenu.addItem(NSMenuItem(title: "Hide \(appName)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h"))
        let hideOthers = NSMenuItem(title: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(hideOthers)
        appMenu.addItem(NSMenuItem(title: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: ""))
        appMenu.addItem(.separator())
        appMenu.addItem(NSMenuItem(title: "Settings…", action: #selector(showSettings(_:)), keyEquivalent: ","))
        appMenu.addItem(.separator())
        appMenu.addItem(NSMenuItem(title: "Quit \(appName)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        appMenuItem.submenu = appMenu

        // File menu
        let fileMenuItem = NSMenuItem()
        mainMenu.addItem(fileMenuItem)
        let fileMenu = NSMenu(title: "File")
        fileMenu.delegate = self
        fileMenu.addItem(NSMenuItem(title: "New", action: #selector(newDocument(_:)), keyEquivalent: "n"))
        fileMenu.addItem(NSMenuItem(title: "New from Template…", action: #selector(newFromTemplate(_:)), keyEquivalent: ""))
        fileMenu.addItem(NSMenuItem(title: "Open…", action: #selector(openDocument(_:)), keyEquivalent: "o"))
        let openRecentItem = NSMenuItem(title: "Open Recent", action: nil, keyEquivalent: "")
        openRecentItem.submenu = openRecentMenu
        openRecentMenu.delegate = self
        fileMenu.addItem(openRecentItem)
        fileMenu.addItem(.separator())
        fileMenu.addItem(NSMenuItem(title: "Close", action: #selector(closeWindow(_:)), keyEquivalent: "w"))
        fileMenu.addItem(NSMenuItem(title: "Save", action: #selector(saveDocument(_:)), keyEquivalent: "s"))
        let saveAsItem = NSMenuItem(title: "Save As…", action: #selector(saveAsDocument(_:)), keyEquivalent: "s")
        saveAsItem.keyEquivalentModifierMask = [.command, .shift]
        saveAsItem.image = NSImage(systemSymbolName: "square.and.arrow.down.on.square", accessibilityDescription: "Save As")
        fileMenu.addItem(saveAsItem)
        fileMenu.addItem(NSMenuItem(title: "Save as Template…", action: #selector(saveAsTemplate(_:)), keyEquivalent: ""))
        fileMenu.addItem(NSMenuItem(title: "Show in Finder", action: #selector(showInFinder(_:)), keyEquivalent: ""))
        fileMenu.addItem(.separator())
        fileMenu.addItem(buildExportItem(submenu: exportSubmenu))
        fileMenu.addItem(buildRunShortcutItem(submenu: shortcutsSubmenu))
        fileMenuItem.submenu = fileMenu

        // Standard edit menu
        let editMenuItem = NSMenuItem()
        mainMenu.addItem(editMenuItem)
        let editMenu = NSMenu(title: "Edit")
        let undoItem = menuItem(title: "Undo", action: #selector(undoEdit(_:)), keymapAction: "undo")
        undoItem.image = NSImage(systemSymbolName: "arrow.uturn.backward", accessibilityDescription: "Undo")
        editMenu.addItem(undoItem)
        let redoItem = menuItem(title: "Redo", action: #selector(redoEdit(_:)), keymapAction: "redo")
        redoItem.image = NSImage(systemSymbolName: "arrow.uturn.forward", accessibilityDescription: "Redo")
        editMenu.addItem(redoItem)
        editMenu.addItem(.separator())
        editMenu.addItem(NSMenuItem(title: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x"))
        editMenu.addItem(NSMenuItem(title: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c"))
        editMenu.addItem(NSMenuItem(title: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v"))
        let matchStyleItem = NSMenuItem(title: "Paste and Match Style", action: #selector(pasteAndMatchStyle(_:)), keyEquivalent: "v")
        matchStyleItem.keyEquivalentModifierMask = [.command, .option, .shift]
        matchStyleItem.target = self
        editMenu.addItem(matchStyleItem)
        editMenu.addItem(NSMenuItem(title: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a"))
        editMenu.addItem(.separator())
        let findItem = jsMenuItem(title: "Find", js: "MU.toggleSearch()", keymapAction: "search")
        findItem.image = NSImage(systemSymbolName: "magnifyingglass", accessibilityDescription: "Find")
        editMenu.addItem(findItem)
        editMenu.addItem(buildSpellingSubmenuItem())
        editMenu.addItem(buildSuggestionsSubmenuItem())
        editMenu.delegate = self
        editMenuItem.submenu = editMenu

        // Format menu driven by app's toolbarconfig.json
        let config = ToolbarConfig.fromDefaults()
        if let formatMenu = buildFormatMenu(from: config) {
            let formatMenuItem = NSMenuItem()
            formatMenuItem.submenu = formatMenu
            mainMenu.addItem(formatMenuItem)
        }

        // Standard view menu
        let viewMenuItem = NSMenuItem()
        mainMenu.addItem(viewMenuItem)
        let viewMenu = NSMenu(title: "View")
        viewMenu.addItem(NSMenuItem(title: "Actual Size", action: #selector(MarkupWKWebView.zoomToActualSize(_:)), keyEquivalent: "0"))
        let zoomIn = NSMenuItem(title: "Zoom In", action: #selector(MarkupWKWebView.zoomIn(_:)), keyEquivalent: "+")
        zoomIn.keyEquivalentModifierMask = .command
        zoomIn.image = NSImage(systemSymbolName: "plus.magnifyingglass", accessibilityDescription: "Zoom In")
        viewMenu.addItem(zoomIn)
        let zoomOut = NSMenuItem(title: "Zoom Out", action: #selector(MarkupWKWebView.zoomOut(_:)), keyEquivalent: "-")
        zoomOut.keyEquivalentModifierMask = .command
        zoomOut.image = NSImage(systemSymbolName: "minus.magnifyingglass", accessibilityDescription: "Zoom Out")
        viewMenu.addItem(zoomOut)
        viewMenu.addItem(.separator())
        let toggleFullScreen = NSMenuItem(title: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        toggleFullScreen.keyEquivalentModifierMask = [.command, .control]
        viewMenu.addItem(toggleFullScreen)
        viewMenu.addItem(.separator())
        viewMenu.addItem(buildToggleToolbarItem())
        viewMenu.addItem(buildToggleSidePanelItem())
        viewMenu.addItem(.separator())
        viewMenu.addItem(buildToggleSourceItem())
        viewMenuItem.submenu = viewMenu

        // Standard window menu
        let windowMenuItem = NSMenuItem()
        mainMenu.addItem(windowMenuItem)
        let windowMenu = NSMenu(title: "Window")
        windowMenu.addItem(NSMenuItem(title: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m"))
        windowMenu.addItem(NSMenuItem(title: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: ""))
        windowMenu.addItem(.separator())
        windowMenu.addItem(NSMenuItem(title: "Bring All to Front", action: #selector(NSApplication.arrangeInFront(_:)), keyEquivalent: ""))
        windowMenuItem.submenu = windowMenu
        NSApp.windowsMenu = windowMenu

        // Develop menu (debug builds only)
#if DEBUG
        let developMenuItem = NSMenuItem()
        let developMenu = NSMenu(title: "Develop")
        developMenu.addItem(NSMenuItem(title: "Clear UserDefaults", action: #selector(clearUserDefaults(_:)), keyEquivalent: ""))
        developMenu.addItem(NSMenuItem(title: "Clear Cache Directory", action: #selector(clearCacheDir(_:)), keyEquivalent: ""))
        developMenu.addItem(NSMenuItem(title: "Show Welcome", action: #selector(resetWelcome(_:)), keyEquivalent: ""))
        developMenu.addItem(NSMenuItem(title: "Forget Last Run Build", action: #selector(forgetLastRunBuild(_:)), keyEquivalent: ""))
        developMenu.addItem(NSMenuItem(title: "Treat as Release", action: #selector(toggleRelease(_:)), keyEquivalent: ""))
        developMenuItem.submenu = developMenu
        mainMenu.addItem(developMenuItem)
#endif

        // Standard help menu
        let helpMenuItem = NSMenuItem()
        mainMenu.addItem(helpMenuItem)
        let helpMenu = NSMenu(title: "Help")
        let helpItem = NSMenuItem(title: "\(appName) Help", action: #selector(NSApplication.showHelp(_:)), keyEquivalent: "?")
        helpMenu.addItem(helpItem)
        let shortcutsItem = NSMenuItem(title: "Hotkeys", action: #selector(showKeyboardShortcuts(_:)), keyEquivalent: "")
        shortcutsItem.target = self
        helpMenu.addItem(shortcutsItem)
        helpMenuItem.submenu = helpMenu
        NSApp.helpMenu = helpMenu
        
        return mainMenu
    }

    // MARK: - Items shared with the context menu

    func buildExportItem(submenu: NSMenu) -> NSMenuItem {
        let item = NSMenuItem(title: "Export", action: nil, keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "square.and.arrow.up", accessibilityDescription: "Export")
        item.submenu = submenu
        return item
    }

    func buildRunShortcutItem(submenu: NSMenu) -> NSMenuItem {
        let item = NSMenuItem(title: "Run Shortcut", action: nil, keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "bolt", accessibilityDescription: "Run Shortcut")
        item.submenu = submenu
        return item
    }

    func buildToggleToolbarItem() -> NSMenuItem {
        let item = NSMenuItem(title: "Toggle Toolbar", action: #selector(toggleToolbar(_:)), keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "inset.filled.topthird.rectangle", accessibilityDescription: "Toggle Toolbar")
        item.target = self
        return item
    }

    func buildToggleSidePanelItem() -> NSMenuItem {
        let item = NSMenuItem(title: "Toggle Right Side Panel", action: #selector(toggleSidePanel(_:)), keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "sidebar.right", accessibilityDescription: "Toggle Right Side Panel")
        item.target = self
        return item
    }

    func buildToggleSourceItem() -> NSMenuItem {
        let item = menuItem(title: "Toggle Source", action: #selector(toggleSource(_:)), keymapAction: "source")
        item.image = NSImage(systemSymbolName: "chevron.left.slash.chevron.right", accessibilityDescription: "Toggle Source")
        item.target = self
        return item
    }

    // MARK: - Config-driven menu building

    /// Create an NSMenuItem with key binding from the keymap config.
    private func menuItem(title: String, action: Selector, keymapAction: String) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: "")
        item.identifier = Self.keymapIdentifier(for: keymapAction)
        apply(keymap?.binding(for: keymapAction), to: item)
        return item
    }

    private static let keymapIdentifierPrefix = "keymap."

    /// Marks a menu item as driven by the keymap action, so `applyKeymap` can find it again.
    private static func keymapIdentifier(for action: String) -> NSUserInterfaceItemIdentifier {
        NSUserInterfaceItemIdentifier(keymapIdentifierPrefix + action)
    }

    private func apply(_ binding: KeyBinding?, to item: NSMenuItem) {
        item.keyEquivalent = binding?.keyEquivalent ?? ""
        item.keyEquivalentModifierMask = binding?.modifierMask ?? []
    }

    /// Makes `newKeymap` current and gives every keymap-driven item in `menu` its binding, so a change in Settings
    /// shows in the menu without a relaunch. An action with no binding leaves its item without a shortcut.
    func applyKeymap(_ newKeymap: KeymapConfig, to menu: NSMenu? = NSApplication.shared.mainMenu) {
        keymap = newKeymap
        func update(_ menu: NSMenu) {
            for item in menu.items {
                if let id = item.identifier?.rawValue, id.hasPrefix(Self.keymapIdentifierPrefix) {
                    apply(newKeymap.binding(for: String(id.dropFirst(Self.keymapIdentifierPrefix.count))), to: item)
                }
                if let submenu = item.submenu { update(submenu) }
            }
        }
        if let menu { update(menu) }
    }

    func buildFormatMenu(from config: ToolbarConfig) -> NSMenu? {
        let visibility = config.visibility

        // Collect submenus in order specified by the ordering config
        var orderedEntries: [(Int, NSMenuItem)] = []

        if visibility["insertBar"] == true, let submenuItem = buildInsertSubmenuItem(from: config) {
            let order = config.ordering["insertBar"] ?? 20
            orderedEntries.append((order, submenuItem))
        }
        if visibility["styleMenu"] == true, let submenuItem = buildStyleSubmenuItem(from: config) {
            let order = config.ordering["styleMenu"] ?? 30
            orderedEntries.append((order, submenuItem))
        }
        if visibility["styleBar"] == true {
            let styleBar = config.styleBar
            if styleBar["list"] == true {
                let order = config.ordering["styleBar"] ?? 40
                for item in buildListItems() {
                    orderedEntries.append((order, item))
                }
            }
            if styleBar["dent"] == true {
                let order = (config.ordering["styleBar"] ?? 40) + 1
                for item in buildDentItems() {
                    orderedEntries.append((order, item))
                }
            }
        }
        if visibility["formatBar"] == true {
            let order = config.ordering["formatBar"] ?? 50
            for item in buildFormatItems(from: config) {
                orderedEntries.append((order, item))
            }
        }

        guard !orderedEntries.isEmpty else { return nil }

        // Stable sort by order
        orderedEntries.sort { $0.0 < $1.0 }

        let formatMenu = NSMenu(title: "Format")
        var lastOrder: Int?
        for (order, item) in orderedEntries {
            if let last = lastOrder, last != order {
                formatMenu.addItem(.separator())
            }
            formatMenu.addItem(item)
            lastOrder = order
        }
        return formatMenu
    }

    // MARK: - Undo and redo

    /// Whether the clipboard holds text, which Paste and Match Style needs.
    var pasteboardHasText: Bool { !(pasteboard.string(forType: .string) ?? "").isEmpty }

    /// Whether the clipboard holds anything Paste can use: text, or another kind of content such as an image.
    var pasteboardHasContent: Bool {
        let kinds: [UTType] = [.image, .fileURL, .url, .html, .rtf, .rtfd, .pdf]
        return pasteboardHasText || pasteboard.canReadItem(withDataConformingToTypes: kinds.map(\.identifier))
    }

    /// Whether the window of the editor that commands go to is the one taking keystrokes, which it is not while
    /// Settings or About is.
    var documentWindowIsKey: Bool {
        guard let window = MarkupEditor.selectedWebView?.window else { return false }
        return window === NSApp.keyWindow
    }

    /// The text view that has focus while the source view shows, or nil when the web view edits.
    var focusedTextView: NSTextView? {
        NSApp.keyWindow?.firstResponder as? NSTextView
    }

    @objc private func undoEdit(_ sender: Any?) {
        if let undoManager = focusedTextView?.undoManager {
            undoManager.undo()
        } else {
            MarkupEditor.selectedWebView?.undoFromMenu(sender)
        }
    }

    @objc private func redoEdit(_ sender: Any?) {
        if let undoManager = focusedTextView?.undoManager {
            undoManager.redo()
        } else {
            MarkupEditor.selectedWebView?.redoFromMenu(sender)
        }
    }

    func validateMenuItem(_ menuItem: NSMenuItem) -> Bool {
        switch menuItem.action {
#if DEBUG
        case #selector(toggleRelease(_:)):
            menuItem.state = UserDefaults.standard.bool(forKey: MarkupEditorApp.treatAsReleaseKey) ? .on : .off
            return true
#endif
        case #selector(undoEdit(_:)):
            if let textView = focusedTextView { return textView.undoManager?.canUndo ?? false }
            return MarkupEditor.selectedWebView?.validateMenuItem(NSMenuItem(title: "", action: #selector(MarkupWKWebView.undoFromMenu(_:)), keyEquivalent: "")) ?? false
        case #selector(redoEdit(_:)):
            if let textView = focusedTextView { return textView.undoManager?.canRedo ?? false }
            return MarkupEditor.selectedWebView?.validateMenuItem(NSMenuItem(title: "", action: #selector(MarkupWKWebView.redoFromMenu(_:)), keyEquivalent: "")) ?? false
        case #selector(exportAction(_:)):
            // An export is made from the document view, which does not hold what is typed in the source view.
            return !suggestionsState().sourceShowing
        case #selector(pasteAndMatchStyle(_:)):
            guard pasteboardHasText else { return false }
            if focusedTextView != nil { return true }
            // The document view is behind the source view, so only a focused text view can take the paste there.
            return !suggestionsState().sourceShowing && documentWindowIsKey
        case #selector(saveAsTemplate(_:)):
            // Only a Markdown document can be a template.
            return !(AppControl.shared.document?.isHTMLish ?? false)
        case #selector(toggleToolbar(_:)):
            // The toolbar button only exists when the toolbar is toggleable.
            return AppConfig.shared.isToggled()
        case #selector(tableCreateSubmenu(_:)):
            // A table cannot be created inside a table, and the source view has no editor to create one in.
            let selection = MarkupEditor.selectionState
            return !suggestionsState().sourceShowing && selection.isEnabled("tableCreate") && !selection.isInTable
        case #selector(showInFinder(_:)):
            // An untitled document has no file to show, and a file deleted behind the app's back is not there to reveal.
            guard let url = AppControl.shared.document?.url else { return false }
            return FileManager.default.fileExists(atPath: url.path(percentEncoded: false))
        default:
            guard menuItem.action == #selector(executeMenuJS(_:)), let js = menuItem.representedObject as? String else { return true }
            let state = suggestionsState()
            // These commands act on the document view, which is not showing alongside the source view.
            guard !state.sourceShowing else { return false }
            if let command = Self.editorCommandName(for: js), !MarkupEditor.selectionState.isEnabled(command) { return false }
            guard Self.suggestionCommands.contains(js) else { return true }
            guard state.enabled && state.pending > 0 else { return false }
            return state.selected || !Self.selectedSuggestionCommands.contains(js)
        }
    }

    // MARK: - Insert menu via executeJavaScript

    /// The name the editor reports in its disabled commands for a menu item's JavaScript, or nil if it reports none.
    static func editorCommandName(for js: String) -> String? {
        if js.hasPrefix("MU.insertTable(") { return "tableCreate" }
        if js.hasPrefix("MU.addRow(") || js.hasPrefix("MU.addCol(") || js.hasPrefix("MU.deleteTableArea(") { return "tableEdit" }
        switch js {
        case "MU.openImageDialog()": return "image"
        case "MU.insertHRule()": return "hrule"
        default: return nil
        }
    }

    /// The action of the Create item, which only opens its submenu. It has an action so that it can be disabled.
    @objc func tableCreateSubmenu(_ sender: NSMenuItem) {}

    /// Execute a JavaScript command on the selected MarkupWKWebView.
    /// Menu items store their JS command string in representedObject.
    @objc func executeMenuJS(_ sender: NSMenuItem) {
        guard let js = sender.representedObject as? String else { return }
        MarkupEditor.selectedWebView?.executeJavaScript(js) { _, _ in
            Task { await AppControl.shared.refreshPendingSuggestions(ifPending: true) }
        }
    }

    /// Create an NSMenuItem whose action calls executeJavaScript with the given JS command.
    func jsMenuItem(title: String, js: String, keyEquivalent: String = "", modifierMask: NSEvent.ModifierFlags = .command) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: #selector(executeMenuJS(_:)), keyEquivalent: keyEquivalent)
        item.keyEquivalentModifierMask = modifierMask
        item.representedObject = js
        item.target = self
        return item
    }

    /// Create a JS menu item with key binding from the keymap config.
    private func jsMenuItem(title: String, js: String, keymapAction: String) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: #selector(executeMenuJS(_:)), keyEquivalent: "")
        item.identifier = Self.keymapIdentifier(for: keymapAction)
        item.representedObject = js
        item.target = self
        apply(keymap?.binding(for: keymapAction), to: item)
        return item
    }

    /// The standard spelling commands, sent down the responder chain to the web view.
    func buildSpellingSubmenuItem() -> NSMenuItem {
        let submenu = NSMenu(title: "Spelling and Grammar")
        submenu.addItem(NSMenuItem(title: "Show Spelling and Grammar", action: #selector(NSText.showGuessPanel(_:)), keyEquivalent: ":"))
        submenu.addItem(NSMenuItem(title: "Check Document Now", action: #selector(NSText.checkSpelling(_:)), keyEquivalent: ";"))
        submenu.addItem(.separator())
        submenu.addItem(NSMenuItem(title: "Check Spelling While Typing", action: #selector(NSTextView.toggleContinuousSpellChecking(_:)), keyEquivalent: ""))
        submenu.addItem(NSMenuItem(title: "Check Grammar With Spelling", action: #selector(NSTextView.toggleGrammarChecking(_:)), keyEquivalent: ""))
        let item = NSMenuItem(title: "Spelling and Grammar", action: nil, keyEquivalent: "")
        item.submenu = submenu
        return item
    }

    /// Edit > Suggestions: step through, or settle all at once, the proposals an assistant made.
    /// The item is hidden while assistants are off, and its commands are enabled only while some suggestion is
    /// pending and the editor, not the source view, is showing; the accept and reject commands that move on also
    /// need the selection to be on a suggestion (see `suggestionsState`).
    /// The shortcuts come from keymapconfig.json. By default the `'` key moves: Cmd-' goes to the next suggestion and
    /// Cmd-Shift-' to the previous (Xcode's next/previous issue chords), and adding Option accepts the selected
    /// suggestion first while Control rejects it. Accept All and Reject All change text throughout, so they carry no
    /// shortcut. Return and Shift+Return, which only the editor handles, accept and reject and go to the next one.
    /// AppKit matches a key equivalent against the key's characters with Shift applied, so a Previous binding is
    /// the shifted character `"` without Shift in the spec: `'` with Shift is displayed the same and is never
    /// delivered (pinned in SuggestionsHeadlessTests).
    func buildSuggestionsSubmenuItem() -> NSMenuItem {
        let bindings = keymap ?? KeymapConfig()
        func command(_ title: String, _ js: String, _ action: String) -> NSMenuItem {
            let item = jsMenuItem(title: title, js: js, modifierMask: [])
            item.identifier = Self.keymapIdentifier(for: action)
            apply(bindings.binding(for: action), to: item)
            return item
        }
        let submenu = NSMenu(title: "Suggestions")
        submenu.addItem(command("Next Suggestion", "MU.nextSuggestion()", "suggestionNext"))
        submenu.addItem(command("Previous Suggestion", "MU.previousSuggestion()", "suggestionPrevious"))
        submenu.addItem(.separator())
        submenu.addItem(command("Accept+Next", "MU.acceptAndNextSuggestion()", "suggestionAcceptNext"))
        submenu.addItem(command("Accept+Previous", "MU.acceptAndPreviousSuggestion()", "suggestionAcceptPrevious"))
        submenu.addItem(command("Reject+Next", "MU.rejectAndNextSuggestion()", "suggestionRejectNext"))
        submenu.addItem(command("Reject+Previous", "MU.rejectAndPreviousSuggestion()", "suggestionRejectPrevious"))
        submenu.addItem(.separator())
        submenu.addItem(jsMenuItem(title: "Accept All Suggestions", js: "MU.acceptAllSuggestions()", modifierMask: []))
        submenu.addItem(jsMenuItem(title: "Reject All Suggestions", js: "MU.rejectAllSuggestions()", modifierMask: []))
        let item = NSMenuItem(title: "Suggestions", action: nil, keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "text.badge.checkmark", accessibilityDescription: "Suggestions")
        item.submenu = submenu
        return item
    }

    private func buildInsertSubmenuItem(from config: ToolbarConfig) -> NSMenuItem? {
        let items = config.insertBar
        let submenu = NSMenu(title: "Insert")

        if items["link"] == true {
            let linkItem = menuItem(title: "Link", action: #selector(MarkupWKWebView.openLinkDialogFromMenu), keymapAction: "link")
            linkItem.image = NSImage(systemSymbolName: "link", accessibilityDescription: "Link")
            submenu.addItem(linkItem)
        }
        if items["image"] == true {
            let imageItem = jsMenuItem(title: "Image", js: "MU.openImageDialog()", keymapAction: "image")
            imageItem.image = NSImage(systemSymbolName: "photo", accessibilityDescription: "Image")
            submenu.addItem(imageItem)
        }
        if items["tableMenu"] == true {
            let tableItem = buildTableSubmenuItem(from: config)
            tableItem.image = NSImage(systemSymbolName: "squareshape.split.3x3", accessibilityDescription: "Table")
            submenu.addItem(tableItem)
        }
        if items["hRule"] == true {
            let hRuleItem = jsMenuItem(title: "Horizontal Rule", js: "MU.insertHRule()", keymapAction: "hrule")
            hRuleItem.image = NSImage(systemSymbolName: "minus", accessibilityDescription: "Horizontal Rule")
            submenu.addItem(hRuleItem)
        }

        guard submenu.numberOfItems > 0 else { return nil }
        let item = NSMenuItem(title: "Insert", action: nil, keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "text.insert", accessibilityDescription: "Insert")
        item.submenu = submenu
        return item
    }

    func buildTableSubmenuItem(from config: ToolbarConfig) -> NSMenuItem {
        let tableItem = NSMenuItem(title: "Table", action: nil, keyEquivalent: "")
        let tableMenu = NSMenu(title: "Table")

        // Create submenu — rows x cols grid
        let createItem = NSMenuItem(title: "Create", action: #selector(tableCreateSubmenu(_:)), keyEquivalent: "")
        createItem.target = self
        let createMenu = NSMenu(title: "Create")
        for rows in 1...4 {
            let rowItem = NSMenuItem(title: "\(rows) Row\(rows > 1 ? "s" : "")", action: nil, keyEquivalent: "")
            let rowMenu = NSMenu(title: "\(rows) Row\(rows > 1 ? "s" : "")")
            for cols in 1...4 {
                rowMenu.addItem(jsMenuItem(title: "\(cols) Col\(cols > 1 ? "s" : "")", js: "MU.insertTable(\(rows), \(cols))"))
            }
            rowItem.submenu = rowMenu
            createMenu.addItem(rowItem)
        }
        createItem.submenu = createMenu
        tableMenu.addItem(createItem)

        // Add submenu
        let addItem = NSMenuItem(title: "Add", action: nil, keyEquivalent: "")
        let addMenu = NSMenu(title: "Add")
        addMenu.addItem(jsMenuItem(title: "Row Above", js: "MU.addRow(\"BEFORE\")"))
        addMenu.addItem(jsMenuItem(title: "Row Below", js: "MU.addRow(\"AFTER\")"))
        addMenu.addItem(jsMenuItem(title: "Column Before", js: "MU.addCol(\"BEFORE\")"))
        addMenu.addItem(jsMenuItem(title: "Column After", js: "MU.addCol(\"AFTER\")"))
        addItem.submenu = addMenu
        tableMenu.addItem(addItem)

        // Delete submenu
        let deleteItem = NSMenuItem(title: "Delete", action: nil, keyEquivalent: "")
        let deleteMenu = NSMenu(title: "Delete")
        deleteMenu.addItem(jsMenuItem(title: "Row", js: "MU.deleteTableArea(\"ROW\")"))
        deleteMenu.addItem(jsMenuItem(title: "Column", js: "MU.deleteTableArea(\"COL\")"))
        deleteMenu.addItem(jsMenuItem(title: "Table", js: "MU.deleteTableArea(\"TABLE\")"))
        deleteItem.submenu = deleteMenu
        tableMenu.addItem(deleteItem)

        tableItem.submenu = tableMenu
        return tableItem
    }

    private func buildStyleSubmenuItem(from config: ToolbarConfig) -> NSMenuItem? {
        var styleEntries: [(key: String, selector: Selector, defaultTitle: String)] = []
        if let pTitle = config.name(forTag: "p") { styleEntries.append(("p", #selector(MarkupWKWebView.pStyle), pTitle)) }
        if let h1Title = config.name(forTag: "h1") { styleEntries.append(("h1", #selector(MarkupWKWebView.h1Style), h1Title)) }
        if let h2Title = config.name(forTag: "h2") { styleEntries.append(("h2", #selector(MarkupWKWebView.h2Style), h2Title)) }
        if let h3Title = config.name(forTag: "h3") { styleEntries.append(("h3", #selector(MarkupWKWebView.h3Style), h3Title)) }
        if let h4Title = config.name(forTag: "h4") { styleEntries.append(("h4", #selector(MarkupWKWebView.h4Style), h4Title)) }
        if let h5Title = config.name(forTag: "h5") { styleEntries.append(("h5", #selector(MarkupWKWebView.h5Style), h5Title)) }
        if let h6Title = config.name(forTag: "h6") { styleEntries.append(("h6", #selector(MarkupWKWebView.h6Style), h6Title)) }
        if let preTitle = config.name(forTag: "pre") { styleEntries.append(("pre", #selector(MarkupWKWebView.preStyle), preTitle)) }

        let submenu = NSMenu(title: "Style")
        for entry in styleEntries {
            if let label = config.styleMenu[entry.key] {
                let title = label ?? entry.defaultTitle
                submenu.addItem(menuItem(title: title, action: entry.selector, keymapAction: entry.key))
            }
        }

        guard submenu.numberOfItems > 0 else { return nil }
        let item = NSMenuItem(title: "Style", action: nil, keyEquivalent: "")
        item.image = NSImage(systemSymbolName: "paragraphsign", accessibilityDescription: "Style")
        item.submenu = submenu
        return item
    }

    private func buildListItems() -> [NSMenuItem] {
        let bullets = menuItem(title: "Bullets", action: #selector(MarkupWKWebView.bullets), keymapAction: "bullet")
        bullets.image = NSImage(systemSymbolName: "list.bullet", accessibilityDescription: "Bullets")
        let numbers = menuItem(title: "Numbers", action: #selector(MarkupWKWebView.numbers), keymapAction: "number")
        numbers.image = NSImage(systemSymbolName: "list.number", accessibilityDescription: "Numbers")
        return [bullets, numbers]
    }

    private func buildDentItems() -> [NSMenuItem] {
        let indent = menuItem(title: "Indent", action: #selector(MarkupWKWebView.indentFromMenu), keymapAction: "indent")
        indent.image = NSImage(systemSymbolName: "increase.indent", accessibilityDescription: "Indent")
        let outdent = menuItem(title: "Outdent", action: #selector(MarkupWKWebView.outdentFromMenu), keymapAction: "outdent")
        outdent.image = NSImage(systemSymbolName: "decrease.indent", accessibilityDescription: "Outdent")
        return [indent, outdent]
    }

    private func buildFormatItems(from config: ToolbarConfig) -> [NSMenuItem] {
        let items = config.formatBar
        var children = [NSMenuItem]()

        if items["bold"] == true {
            let item = menuItem(title: "Bold", action: #selector(MarkupWKWebView.bold), keymapAction: "bold")
            item.image = NSImage(systemSymbolName: "bold", accessibilityDescription: "Bold")
            children.append(item)
        }
        if items["italic"] == true {
            let item = menuItem(title: "Italic", action: #selector(MarkupWKWebView.italic), keymapAction: "italic")
            item.image = NSImage(systemSymbolName: "italic", accessibilityDescription: "Italic")
            children.append(item)
        }
        if items["underline"] == true {
            let item = menuItem(title: "Underline", action: #selector(MarkupWKWebView.underline), keymapAction: "underline")
            item.image = NSImage(systemSymbolName: "underline", accessibilityDescription: "Underline")
            children.append(item)
        }
        if items["code"] == true {
            let item = menuItem(title: "Code", action: #selector(MarkupWKWebView.code), keymapAction: "code")
            item.image = NSImage(systemSymbolName: "curlybraces", accessibilityDescription: "Code")
            children.append(item)
        }
        if items["strikethrough"] == true {
            let item = menuItem(title: "Strikethrough", action: #selector(MarkupWKWebView.strike), keymapAction: "strikethrough")
            item.image = NSImage(systemSymbolName: "strikethrough", accessibilityDescription: "Strikethrough")
            children.append(item)
        }
        if items["subscript"] == true {
            let item = menuItem(title: "Subscript", action: #selector(MarkupWKWebView.subscriptText), keymapAction: "subscript")
            item.image = NSImage(systemSymbolName: "textformat.subscript", accessibilityDescription: "Subscript")
            children.append(item)
        }
        if items["superscript"] == true {
            let item = menuItem(title: "Superscript", action: #selector(MarkupWKWebView.superscript), keymapAction: "superscript")
            item.image = NSImage(systemSymbolName: "textformat.superscript", accessibilityDescription: "Superscript")
            children.append(item)
        }

        return children
    }
}
