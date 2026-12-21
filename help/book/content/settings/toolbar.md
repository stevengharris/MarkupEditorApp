---
title: Toolbar Settings
section: toolbar
order: 3
helpanchor: ""
description: The Toolbar tab of MarkupEditor settings.
---

# Toolbar Settings

Toolbar settings are divided into four areas:

***Visibility***: Whether the toolbar shows at all, which sub toolbars show, and in what order.

***Insert***: Which parts of the *Insert Bar* should show.

***Style***: Which parts of the *Style Bar* should show, and the strings to use in the *Style Menu*.

***Format***: Which buttons should show in the *Format Bar*.

> **Note**: Changes in the Toolbar affect whether something is displayed, but they do not remove the capability from the editor itself. For example, while you may not want undo and redo buttons to be shown, you will almost certainly want to be able to undo (⌘Z) and redo (⇧⌘Z). If you want a capability removed, you should remove it from the toolbar and clear the [Hotkey](hotkeys.md) that is defined for it.

<img src="2A052D1E-1FA0-4938-8901-CB6C6F696DB8.PNG" width="559" height="598">

## Visibility

You can choose to keep the toolbar hidden, always visible, or be able to toggle the bar on and off using a button in the app toolbar. Of course, if you hide it, you need to come back to *Settings* to either unhide it or make it toggleable if you want to see it again. It is set to *toggled* by default.

The default ordering of the toolbar segments is shown above. The *Correction Bar* shows undo and redo buttons, which are hidden by default. Reorder the toolbar by dragging the icon on the right.

The toolbar updates as you make changes, so there is no "preview" in *Settings*.

## Insert

Select the items you want to be able to insert into a document. Perhaps in the documents you work on, horizontal rules should not be inserted.

## Style

By default, the toolbar shows the name of the paragraph style at the selection. This lets you see immediately whether the header you select is H2 or H3, for example. The name itself takes up toolbar space, so if you prefer a more compact button-type presentation, deselect *Show name*. You can choose to hide the list types and indent/outdent buttons as well.

MarkupEditor uses English names for the HTML elements `H1-H6` and `Code`. It calls a `P` element "Normal" by default. If you prefer other names in the drop-down menu and toolbar, modify them in the *Style* settings.

## Format

By default, MarkupEditor follows GitHub Flavored Markdown and only allows **bold**, *italic*, `code`, and ~~strikethrough~~ text formatting. If for some reason you don't want those buttons in the toolbar, turn them off in the *Format* settings.