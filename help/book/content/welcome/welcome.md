---
title: Getting Started
section: welcome
order: 1
helpanchor: ""
description: Brief overview of MarkupEditor and its documentation.
---

# Getting Started

MarkupEditor is an open source, macOS-native WYSIWYG editor for Markdown. MarkupEditor is supported through subscriptions. A paid subscription lets you install updates automatically or manually from within the app. If you find MarkupEditor to be useful, please create an account on [markupeditor.app](https://www.markupeditor.app) and use the link on the [Downloads](https://www.markupeditor.app/downloads/) page to subscribe.

This document tells you how to use MarkupEditor. If you are interested in working on or extending MarkupEditor itself, you should start with the [README in the repository](https://github.com/stevengharris/MarkupEditorApp). On the left below is how that `README.md` looks if you opened it in MarkupEditor. It shows the standard *MarkupEditor document* view, with the editing toolbar toggled on. The document is fully formatted in real-time as you edit. On the right is what you see if you toggle the view to show the Markdown source. You can edit the Markdown source, too, if you want - but avoiding that is why you're here, isn't it?

| <img src="C2C82FE9-ED3C-4A01-9789-E3277BF1F4AF.PNG" width="369" height="412"> | <img src="9F4F07A4-F6F7-4B81-8577-584EB4F26CB0.PNG" width="369" height="412"> |
| --- | --- |

## Jump In

Learn the mechanics of editing with MarkupEditor in the [Editing](../editing/editing.md) section. This includes discussion of Markdown [front matter](../editing/front-matter.md) and how it is supported in MarkupEditor. 

[Settings](../settings/overview.md) give you a lot of control over the way the editor behaves - for example, toolbar customization, key mappings, opt-in support for AI assistance, and so on. Settings also let you connect to <https://markupeditor.app> so you can get in-app updates with a subscription.

The [right side panel](../side-panel/overview.md) (hidden above) gives you access to a log of your activity in the current editing session (including any errors that occur). In addition, it organizes and lets you manage templates and macOS shortcuts in its [Tools](../side-panel/tools.md) section. [Plugins](../side-panel/plugins.md) are MarkupEditor's mechanism for supporting exporters and codeviews. Exporters transform your document into other forms, like DocX and EPUB. Codeviews let you render the source in code blocks that contain things like maps, diagrams, and math. MarkupEditor comes with a set of plugins you can install and manage from the right side panel, and that may expand over time.

MarkupEditor lets you opt in to [connecting your AI assistant](../ai-assistance/overview.md) to the editor. Once you approve the connection (read-only or read-write), your AI assistant has a set of tools to make block-level changes and offer accept/reject suggestions you can approve within the editor. In addition to the in-flight content of your document, your assistant has access to the current selection in the document, so you can refer to it in your editing commands.

Finally, MarkupEditor comes with a [Command Line Interface](../cli/overview.md) (CLI) that installs along with the app. Use the `markup` command from your terminal. Aside from the handy `markup <filename.md>` to open a file in MarkupEditor, the CLI also lets you invoke any of the exporters you have installed. This is useful for scripting actions after you edit a document. It also makes creating macOS Shortcuts that involve MarkupEditor easier, because if you need to use HTML or PDF or any other formats you can export to in MarkupEditor, it's as easy to access those forms using `markup export`. The CLI has a few other tricks up its sleeve, so please check it out.