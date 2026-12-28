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
