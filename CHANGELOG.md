# Change Log

## MarkupEditor v0.9.17 (20261230.2)

* List fix. Pressing Return at the start of a later paragraph in a list item splits the item, starting a new one at that paragraph.
* Help book. Help opens on Getting Started, which leads the list of pages. The Help book is also online at [markupeditor.app/help](https://www.markupeditor.app/help/).

## MarkupEditor v0.9.16 (20261228)

* Improved HTML Export
  * New HTML Page export, and `markup export --styled` produces HTML that opens styled in a browser.
  * The sample Open in Browser Shortcut is updated to use the new HTML Page export.
* Help book. The Help book contents are complete for the release.
* CLI addition. New `markup orphans` command lists or trashes images that no Markdown file in a folder references, with a Delete Orphaned Images sample Shortcut. `markup current` is removed.
* MCP improvements. Assistants connected over MCP can insert images with a new `insert_image` tool, and images their edits refer to are copied so they display. Editing tools are always offered. A failed call explains the failure, and a refused assistant is told to ask for a reconnect after the app is rebuilt or updated.
* Table fixes. Adding a column, header or row in a table leaves the cursor where it started, including after undo and redo, and undoing a table border change works. The Header and Border table items are removed, and Create Table is disabled inside a table.
* UX improvements
  * View has Toggle Toolbar and Toggle Right Side Panel items, and the toolbar buttons have tooltips. The right side panel opens on the Log area when no area has been saved.
  * Edit has a Spelling and Grammar submenu, and the spelling correction setting turns on Check Spelling While Typing. Spelling correction and autocorrect are off inside code blocks.
  * Saving a template under an existing name warns that it will overwrite it, replacing Restore. Deleting a template and adding one no longer present their confirmation twice.
  * The next suggestion scrolls into view when AI-assistant suggestions are proposed.
  * Running a Shortcut from an untouched untitled document no longer warns about an unsaved document.
  * The log shows the error detail, stack and selection for an uncaught editor error.
  * Copy Image is in the context menu for diagram code blocks.
* Plugins
  * Dependencies are updated to clear npm audit findings.
  * Plugin releases: codeview-mermaid 1.0.5, exporter-docx 1.0.2 and exporter-epub 1.0.2.
  * A new Math codeview plugin renders math code blocks as equations using MathJax. The DOCX and EPUB exporters render equations too.
  * Any codeview that registers a diagram renderer is treated as a diagram on export.

## MarkupEditor v0.9.15 (20261209)

The previous Evaluation and Unlimited versions have been replaced by a single, unrestricted, free release version. A paid subscription is still required to get updates from within the app.

* [[Issue 60](https://github.com/stevengharris/MarkupEditorApp/issues/60)] Drop files onto the editor, and drag a selected image to move it.
* [[Issue 62](https://github.com/stevengharris/MarkupEditorApp/issues/62)] The editor and source view have proper context menus. 
* [[Issue 63](https://github.com/stevengharris/MarkupEditorApp/issues/63)] Images are easier to grab for resizing, and several resizing problems are fixed.
* A very incomplete Help book is available from the Help menu. The book is being edited using MarkupEditor and built from within MarkupEditor using Shortcuts. Refer to the [help README](https://github.com/stevengharris/MarkupEditorApp/blob/v0.9.15/help/README.md) for details.
* The link dialog accepts relative links to other pages, and Option-click opens one in the editor.
* MarkupEditor offers to become the default app for Markdown files in Settings.
* A new setting turns off macOS Writing Tools in the editor.
* Metadata now shows as a source block that you can collapse and edit directly.
* Long words in table cells now wrap.

## MarkupEditor v0.9.14 (20261120)

This is the Beta 4 release. It adds task lists to Markdown documents and lets you run your own Shortcuts from within MarkupEditor.

* Task lists. A list item that begins with `[ ]` or `[x]` in a Markdown document shows as a checkbox that you can click to check and uncheck. Press Enter in a task item to start a new unchecked task, and Backspace at the start of its text to remove the checkbox. Markdown files keep their task list syntax when you save, as `[ ]` and `[x]`. A task list you edit is saved with `*` bullets.
* Shortcuts. Choose Shortcuts from your Shortcuts library in the Tools tab of the side panel, then run one on the open document from File > Run Shortcut, so you can automate publishing or other steps with the tools you already use.
* A fix to a priority warning that macOS 27 reports when MarkupEditor reads your Shortcuts library.

## MarkupEditor v0.9.13 (20261117)

This is the Beta 3 release. It is a quick follow-on to 0.9.12 that handles Beta versions properly and allows users to re-evaluate the product as major/minor versions advance.

* Identify Evaluation Beta releases and a limited time window for them. An Evaluation Beta shows "Beta" in its version and in the About window.
* A new Evaluation Beta, or an Evaluation version with a higher major or minor number, restarts the evaluation period, so you can try it after an earlier evaluation has ended.

## MarkupEditor v0.9.12 (20261116)

* Templates.
  * File > New from Template… starts a document from a template, and File > Save as Template… makes a template from the open document, including the images it uses.
  * A Templates tab in the side panel lists the templates. Add one from a Markdown file or a folder, rename it, edit it, or delete it.
  * Built-in templates are provided, including a README, a Ghost blog post, and a Claude skill. A built-in you have changed shows a Restore… button to put the shipped version back.
  * A template that breaks the rules (one Markdown file, images beside it or in one folder) is refused with a message that says which rule.
  * The Templates tab works with VoiceOver.
* A Shortcuts tab in Settings replaces the Keymap tab, organized like the menu bar.
  * Click a shortcut and press the new keys to record it.
  * Undo, Redo, Find and Source have shortcuts you can change. Search is now called Find throughout.
  * Suggestion shortcuts appear on the Document tab.
* A raw HTML block in Markdown that holds several images now warns that only the first was kept. HTML front matter with centered badges round-trips unchanged.
* File > Show in Finder reveals the open document.
* Menu icons for Undo, Redo, Suggestions, Zoom In, Zoom Out and Export.
* `markup export` can use installed exporter plugins: for example `--format docx` or `--format epub`.
* Opening a second copy of MarkupEditor quits it and brings the running copy forward, so two copies no longer share preferences.
* A document whose file is deleted stays open as untitled.
* The About window shows links to the Privacy Policy and Terms of Use, and a Release Notes button. For an Evaluation version, it shows the expiration date.
* The Log tab shows more of what happens: update checks, sign-in, assistant access, plugin and template problems, and failed conversions. Entries have a time and a level, repeats and the messages of one operation are grouped, and you can filter and sort the log and copy all of it or the rows you select. A marker on the sidebar button shows an unread warning or error.
* Lower idle energy use when AI assistants are enabled.

## MarkupEditor v0.9.11 (20261107)

This is the Beta 2 release.

* Editing a document no longer rewrites parts you didn't change: source is preserved in unedited areas, so diffs stay small.
* You must acknowledge the privacy implications of AI assistance before enabling it.
* Suggestions: an assistant connected through MCP can propose edits instead of changing the document directly. Each suggestion shows the text that would change next to the replacement, with Accept and Reject buttons.
  * Accept or reject the selected suggestion with Return or Shift+Return and move on to the next.
  * The Edit > Suggestions menu adds Next, Previous, Accept All and Reject All.
  * Suggestion-related shortcuts are configurable in Shortcuts settings.
  * App warns before New, Open, Quit or switching to the source view would discard suggestions, and they survive an editor reload.
* Front matter values keep the quoting they had when read.
* Lists are written tight unless an item holds more than one block.
* Unnecessary escaping in Markdown for lone tildes and brackets is removed.
* Internal links do a better job at using GitHub-style, and links with non-ASCII targets work.
* The Table and Source buttons on the metadata block appear only while it is selected.
* Editing links was buggy but is now fixed.
* Saving a document with local images asks for folder access.
* Save panel adds the file extension automatically.
* New `markup export` command converts a Markdown file to HTML or PDF from the command line.
  * HTML export writes tight lists and leaves local images as relative links by default. An "Embed local images" checkbox in the save panel (and `--images embed` on the command line) inlines them instead.
* Mermaid and HTML front matter plugins updated. Install the new versions from the Plugins tab.
* Dependency updates, including fixes for audit findings.

## MarkupEditor v0.9.10 (20261027)

A new Welcome flow replaces the Tour, and Mermaid and DocX move out of the app into separately installed plugins.

* A new Welcome flow replaces the Tour, and lets you choose plugins to install.
* Plugins are installed from a Plugins tab in the side panel. Mermaid and DocX are now separate downloads instead of being built in.
* Mermaid diagrams use Mermaid 12 and match what the Mermaid CLI and GitHub render.
* Mermaid diagrams are exported as images in DocX and EPUB files, and print correctly to PDF.
* PDF export paginates properly, and table cells wrap to fit the page width.
* Undo and Redo work in the source view, and text loaded into it can't be undone away.
* A new setting controls the width of the centered text column.
* More tools for working with document content through MCP, and a configurable connection limit.

## MarkupEditor v0.9.9 (20261016)

* Type a code fence with a language, like ```` ```bash ````, then press Return to start a code block in that language.
* Code in the block you're editing is no longer syntax-highlighted until you move out, which fixes characters dropped by inline predictions.
* The document text sits in a centered, readable column.
* Typing no longer produces curly quotes or em dashes.
* New tables start with a header row and size to their content.
* New hotkeys for images and horizontal rules, and a Horizontal Rule menu item.
* Preliminary MCP support.

## MarkupEditor v0.9.8 (20261005)

This build fixes an expired Evaluation opening a document from Finder: only the upgrade window opens now. If you installed the earlier 0.9.8 build (20260930), install this one over it.

## MarkupEditor v0.9.8 (20260930)

* Subscribers can connect their account in Settings > General. Connected Unlimited copies check for and install updates in the app.
* When the evaluation period ends, an upgrade window offers the Unlimited version.
* The menu bar shows the app as "MarkupEditor".
* The plugin catalog now loads from this repository.

## MarkupEditor v0.9.6 (2026-09-23)

First public Evaluation release.
