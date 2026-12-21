---
title: Using the Editor
section: editing
order: 2
helpanchor: ""
description: How to edit a document.
---

# Using the Editor

As you edit, you will want to organize your document into headings, format text, indent, and so on. Each editing action can be performed using the built-in editing toolbar, and each of the toolbar actions is accessible from the application menu bar. Each action maps to a hotkey combination that is displayed as a hint in the toolbar and in the application menu. For descriptive purposes, let's discuss the toolbar first, since it will help with terminology. Then we will move on to discussing hotkeys and Markdown-style inline markers.

## The Toolbar

This is the default toolbar:

<img src="toolbar-labels.png" alt="The toolbar, with its groups labeled Insert Bar, Style Menu, Style Bar, Format Bar and Search" width="1100" height="178">

### Inserting

The first three items in the *Insert Bar* let you insert a link, image, and table respectively. Each action requires some input from you, so you get a dialog for links and images, and a table sizer for tables. When your selection point is in a link, image, or table, the behavior changes to allow you to edit the selected link, image, or table. The last item in the Insert Bar lets you add a horizontal rule at the selection point.

#### Links

The link dialog points at the selection:

> <img src="DB858B73-5916-427C-A04D-FD6613ABA408.PNG" width="246" height="145">

Opening the dialog on an existing link adds a *Remove* button. The *Link to header* drop-down menu is only shown if the document you are editing has headers.

The internal links to headers follow the GitHub style of using `#` followed by the header text, lowercased, words separated by `-`. (Since a header can be any length, links to headers in MarkupEditor are limited to 40 characters.) For example, a "Setting Paragraph Style" header shows up as a link to `#setting-paragraph-style`.

You can use relative links to point at co-located Markdown documents. Be aware that if you move the document elsewhere, you will need to move the documents its links reference. Also, if you deploy the Markdown document for processing on a backend system, these relative links will typically need to be transformed to HTML and rewritten. This is, in fact, what happens to them when building the Help book you are reading.

#### Images

The image dialog points at the selection point:

> <img src="FAF2F7AE-2B48-4E7D-9F73-D8581307EE36.PNG" width="297" height="142">

Images can be inserted in-line or in their own paragraph. The *Image source* can contain a URL like https://example.com/foo.png, or it can be a relative reference to an image. Use *Description* for the image's alt text.

Use the *Select* button to insert a local image using the standard file picker. When you save a document after inserting a local image, the image is saved alongside your document using a [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) filename. So, your `myFolder/myImage.png` local image will become something like `F90E8BAA-A46A-4735-95DA-14B0F44A6B1B.PNG` in the same directory as the document you are editing.

> **Note**: When you open a Markdown document in MarkupEditor, you have permission to modify it. You do not necessarily have permission to add images to the folder it resides in. If you need those permissions to save a local image, MarkupEditor will prompt you to grant permission when you save the document.

You can change the size of an image you insert using the resizing handles that are presented at the corners when you select the image. Resizing does not modify the image, just the size the image is presented at.

You can also insert an image using drag-and-drop. When the image you are dragging is over the document text, the selection point where it will be dropped is also shown. You can also drag an existing image in the document to a new location.

#### Tables

The table creation/sizing dialog is presented at the selection point:

> <img src="F29731C9-AE75-4566-B94A-B517A9C29D75.PNG" width="214" height="173">

Move your mouse over the grid until it shows you the table size (rows x columns) you want to insert, and then click. The selection point is moved to the top left cell. The top row of the table is the header and is formatted with bold.

Navigate to the next cell in a table after the selection point using the Tab (`⇥`) key. Navigate to the previous cell using `⇧⇥`.

If your selection point is inside of a table, then the Table button or hotkey shortcut will present the table editing dialog at the selection point.

> <img src="D52A34AD-F578-4A7F-B490-719D72FBA5FD.PNG" width="343" height="100">

The drop-down menus in the dialog let you add a row/column before/after the selection point, or delete the row or column the selection is in, or delete the entire table. The *Align* drop-down lets you specify the text alignment of the column.

When you are typing in a table, how do you get out of it and back into a normal paragraph style outside of it? Use `⌘+Return`. This is a common editing pattern used for code blocks as well.

#### Horizontal Rules

Insert a horizontal rule below the selection point using the *Insert horizontal rule* button or its hotkey equivalent. By definition, a horizontal rule is a *block element*, like a paragraph. Delete it by backspacing over it or by selecting it and then hitting *Delete*.

### Setting Paragraph Style

The *Style Menu* drops down to show you the different styles you can set as the *paragraph style* at the selection point. A standard paragraph like this one is called "Normal". The Style Menu shows the paragraph style as you move around the document. This is particularly useful when you want to add a smaller header below the current one - should you add an H3 or an H4? You can figure it out by selecting the header above and seeing which paragraph style the toolbar shows for it.

#### Code Blocks Are Special

Note that *Code* blocks are a paragraph style (as opposed to inline text formatted as `code`). They are special in the sense that you can specify the language for a code block. In Markdown, you would do that using ```` ```language ```` to start the code block. You can use the same approach in MarkupEditor, as we will see later. From the toolbar, however, there is a submenu that allows you to choose a language that has already been used in the document, or define it in a dialog.

Only paragraphs without text formatting, images, and links can be set to be code blocks. The submenu will disable the *Code* option if any text in the selected paragraph contains formatting (like bold) or other things that would make it an invalid code block. If you want to make a paragraph into a code block when it includes formatted text, first select all of its text and then turn off the highlighted buttons in the Format Bar. This removes the formatting and will enable the *Code* item.

When you are typing in a code block, how do you get out of it and back into a normal paragraph style? Use `⌘+Return`. This is a common editing pattern, also used for tables.

### Bullets, Numbers, Indenting, and Outdenting

The *Style Bar* items let you toggle a paragraph between bullets and numbers or remove the bullets and numbers. To add bullets to a normal paragraph, select the bullets button. Switch to numbers by selecting the numbers button. Remove those numbers by unselecting the numbers button.

When you press Return in a list, the editor will either split the list at the selection or add a new list item of the same type. This should feel natural when creating a list of several items. When you want to get out of the list, just continue to press Return at an empty list item. Each Return will outdent until you are back in a normal non-list paragraph.

Indenting in a list moves the current list item to a sublist if it can. Similarly, outdenting in a list moves a sublist to the containing list if it can.

You can indent any paragraph (or image) using the indent button. Indented paragraphs or images can be outdented.

### Formatting Text

The *Format Bar* applies **bold**, *italic*, `code`, or ~~strikethrough~~ formatting to text. They can be *~~**`combined`**~~*.

While you can select text and then format the selection, you can also use the format buttons and their hotkeys to start and end a formatted section. So, for example, if you want to type bold text, press ⌘B and continue typing in **bold** until you press ⌘B again to stop bolding.

> **Note**: If you select a region of text and it contains any formatting, the formatting button will be selected. For example, if your paragraph contains bold text, the bold button will show selected in the toolbar. Pressing the bold button will *unbold* everything in the selection. Pressing it again will bold everything in the selection.

### Search

Pressing the search button will present a search bar, letting you search for text in the document. While a search is active, the Return key does "Find next", and Shift+Return does "Find previous". A button in the search bar lets you do case-sensitive searches, but the default is case-insensitive.

Deselect the search button to stop searching and hide the search bar.

## Editing Across Larger Selections

As noted above, the toolbar can operate across text in a paragraph to apply or remove text formatting within the selection. You can also select across paragraphs and apply or remove formatting or styling. When you select across regions, the toolbar items indicate when at least one area will be changed if you select the button. For example, if you select an area with several bolded words, then the *Bold* button will be highlighted. If you select the bold button, all of the bolding will be removed in that region. Selecting it again will bold the entire region. You can use undo if you make a regional edit by mistake.

## Hotkeys

Hotkeys are assigned to each toolbar action and also to common document-level operations.

### Toolbar Actions

Every toolbar button has a hotkey combination assigned to it. The hotkey shows up when you hover over the toolbar button. You can toggle the toolbar off using the application toolbar and still use the hotkeys for all editing actions.

Hotkeys are easily remapped from *Settings>Hotkeys*. Refer to the [Settings](../settings/overview.md) section for more detail. For convenience, here is a table showing the default mappings for toolbar actions. (By default, the *Correction* toolbar does not show, but you can use the *Undo/Redo* hotkeys.) The table shown here will not reflect changes you have made to the default mappings. The *Help>Hotkeys* menu will open Settings to show you the current mappings and let you edit them.

| Toolbar | Action | Hotkey |
| --- | --- | --- |
| *Correction* | Undo | ⌘Z |
| *Correction* | Redo | ⌘⇧Z |
| *Insert Bar* | Insert or edit link | ⌘K |
| *Insert Bar* | Insert or edit image | ⌃⇧I |
| *Insert Bar* | Insert or edit table | ⌃⇧T |
| *Insert Bar* | Insert horizontal rule | ⌃⇧R |
| *Style Menu* | Normal | ⌃⇧0 |
| *Style Menu* | Header 1 to Header 6 | ⌃⇧1 to ⌃⇧6 |
| *Style Bar* | Toggle bulleted list | ⌃U |
| *Style Bar* | Toggle numbered list | ⌃O |
| *Style Bar* | Increase indent | ⌘] or ⌘> |
| *Style Bar* | Decrease indent | ⌘[ or ⌘\< |
| *Format Bar* | Bold | ⌘B |
| *Format Bar* | Italic | ⌘I |
| *Format Bar* | Code | `` ⌘` `` |
| *Format Bar* | Strikethrough | ⌘~ |
| *Search* | Find | ⌘F |

### Document Actions

Beyond editing actions, the following hotkeys are available. Note that *Toggle Source* (⌘/) switches between the standard MarkupEditor document view and Markdown source view. You can edit in either view.

| Menu | Action | Hotkey |
| --- | --- | --- |
| *MarkupEditor* | Settings | ⌘, |
| *MarkupEditor* | Hide MarkupEditor | ⌘H |
| *MarkupEditor* | Hide Others | ⌘⌥H |
| *MarkupEditor* | Quit MarkupEditor | ⌘Q |
| *File* | New | ⌘N |
| *File* | Open | ⌘O |
| *File* | Close | ⌘W |
| *File* | Save | ⌘S |
| *File* | Save As | ⌘⇧S |
| *Edit* | Cut | ⌘X |
| *Edit* | Copy | ⌘C |
| *Edit* | Paste | ⌘V |
| *Edit* | Paste and Match Style | ⌘⌥⇧V |
| *Edit* | Select All | ⌘A |
| *Edit>Spelling and Grammar* | Show Spelling and Grammar | ⌘: |
| *Edit>Spelling and Grammar* | Check Document Now | ⌘; |
| *Edit>Suggestions* | Next Suggestion | ⌘' |
| *Edit>Suggestions* | Previous Suggestion | ⌘" |
| *Edit>Suggestions* | Accept+Next | ⌘⌥' |
| *Edit>Suggestions* | Accept+Previous | ⌘⌥" |
| *Edit>Suggestions* | Reject+Next | ⌘⌃' |
| *Edit>Suggestions* | Reject+Previous | ⌘⌃" |
| *View* | Actual Size | ⌘0 |
| *View* | Zoom In | ⌘+ |
| *View* | Zoom Out | ⌘- |
| *View* | Enter Full Screen | ⌘⌃F |
| *View* | Toggle Source | ⌘/ |
| *Window* | Minimize | ⌘M |
| *Help* | MarkupEditor Help | ⌘? |

**Note**: The Edit>Suggestions menu is only available when AI assistants are enabled in Settings.

## Using Markdown-Style Inline Markers

If you are used to writing Markdown, then you are used to using markers like `# ` to start an H1 header, or `* ` to begin a bulleted list. It's just convenient, and it might feel more natural to you than using the hotkeys or toolbar. The good news is that you can just continue to use these Markdown-style inline markers like you are used to. Or, if you've never done that before, now is a great time to learn how to take advantage of them.

### Headers/Paragraph Style

Use the number of `#` characters that correspond to the header level you want, followed by a space. The header for this paragraph is an H3, which can be created by typing `### Headers`. As soon as you hit the space key after the `###`, MarkupEditor applies the *Header 3* paragraph style.

> **Note**: What if you actually want three `#` symbols, ***not*** a *Header 3*? You can still get them at the beginning of a normal paragraph by pressing the *Delete* key as soon as the formatting changes to Header 3. Then just type as you would normally. The same rule applies to the other Markdown-style inline markers.

#### Code Blocks

One of the most convenient Markdown hacks is to identify the language used in a code block by following the code block "fence" ```` ``` ```` with the language name. So, beginning your code block with ```` ```html ```` says what follows until another ```` ``` ```` is HTML. This tag makes it possible for code highlighters to apply language-specific rules. It also lets something like ```` ```mermaid ```` tag a code block as containing a Mermaid diagram so that MarkupEditor or a backend processing system can render a diagram according to Mermaid's rules. The same thing works in MarkupEditor. After typing ```` ```bash ````, press *Return* and MarkupEditor will tag the code block as containing bash code. The language shows up in a tab on the right side when you have the block selected. When the block is not selected, the language tab disappears, and MarkupEditor does syntax highlighting to make it easier to read and interpret.

<img src="16E89398-8D9D-4868-BDFE-8060B425ABBF.PNG" width="1540" height="158">

If you are writing a document that contains code blocks, this approach to identifying the language is simpler than using the toolbar.

### Lists and Indenting

Start a bulleted list in a new paragraph with `* `and a numbered list with `1. `. Indent a paragraph by starting it with `> `. The space triggers the style change. As for headers, you can press *Delete* after the style change if what you wanted was actually a paragraph beginning with `*`, a number, or `>`. Lists and indenting inline markers only work at the beginning of a new paragraph. They work inside of tables, because table cells contain empty paragraphs by default. They don't work inside of lists.

### Text Formatting

The Markdown conventions of enclosing text inside of `**`, `*`, `` ` ``, and `~~` for **bold**, *italic*, `code`, and ~~strikethrough~~ work in MarkupEditor. You can also combine them. Like the other Markdown-style inline formatting, once the formatting changes (i.e., you type `*` followed by a word and then another `*` to get a bold word), you can press the *Delete* key to undo the formatting and leave the `*word*`.
