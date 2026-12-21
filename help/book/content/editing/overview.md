---
title: Editing Overview
section: editing
order: 1
helpanchor: ""
description: An overview of how editing works.
---

# Editing Overview

MarkupEditor aims to be a great editor, not just an editor for Markdown. The experience should feel comfortable and natural. Your muscle memory for macOS-native hotkeys should all just work. Experienced hands at editing Markdown text should find that inline notations - like `#` at the beginning of a line to produce an `<H1>` header - should all just work. If you prefer to use a toolbar to access editing functionality, it's built-in and should feel as familiar as the one in your preferred word processing tool. Or, leave the toolbar hidden for a cleaner look. MarkupEditor behavior is highly customizable, as discussed in [Settings](../settings/overview.md).

Still, MarkupEditor's editing functionality centers on and is limited by Markdown itself - more specifically, [GitHub Flavored Markdown](https://github.github.com/gfm/). Markdown doesn't support underlined text, so neither does MarkupEditor. Markdown doesn't let you embed a table in a table, so neither does MarkupEditor.

There *are* some things Markdown allows that are *not* permitted in MarkupEditor. The primary one is arbitrary raw HTML. This is a kind of Swiss Army Knife for people when they hit a wall using Markdown text. Can't center a paragraph? No problem, just splat some HTML in with a (deprecated) `align="center"` attribute. Markdown allows it, right? Well, maybe, maybe not, because eventually your Markdown text is processed to produce HTML, and the HTML you splatted-in might not be allowed during processing (e.g., GitHub strips out `<script>` among other things) or even introduce security issues. The one exception is a block of HTML at the very top of the document, which MarkupEditor supports as front matter, as described in the [Front Matter](front-matter.md) section.

> **Note**: If you load Markdown into MarkupEditor that violates its rules, it will report the issue in the *Log* that is part of the right side panel. MarkupEditor will do its best to load the document, but it won't permit a violation of its own content rules.

To learn more about editing, hotkeys and Markdown shortcuts, and the toolbar, read the [Editing](../editing/editing.md) section.

## HTML and Metadata Front Matter

Many Markdown tools support a common convention called *front matter* - text at the front of a document that is treated specially. Front matter can be used to hold HTML and document metadata. We will be discussing these in more detail in the [Front Matter](front-matter.md) section, because MarkupEditor supports editing them directly and they are important for many Markdown use cases.

## Plugins and Extensibility

Extensibility is a key tenet of MarkupEditor's design. For developers, this means they can add new ways to export documents and present code blocks without having to modify the production MarkupEditor product. These extensions to MarkupEditor are called *plugins*, and there are two flavors: *Exporters* and *Codeviews*. We will be discussing these in more detail in the [Plugins](../side-panel/plugins.md) section.

## Templates and Shortcuts

When you are working on the same kind of document over and over again, a *template* is a handy tool to preload document contents. For example, MarkupEditor's *Help Book Page* template provided the starting point for the page you're reading now. Templates are available from the `File>New from Template` menu. Although MarkupEditor comes with some templates, they are almost always going to be personal, or perhaps shared within an organization. They're easy to create and manage from the right side panel under [*Tools*](../side-panel/tools.md). Check out the [Templates](../side-panel/tools.md#templates) section for more detail.

Shortcuts are a nice macOS feature to automate tasks you perform often, or to capture processes that you do seldom enough not to remember how to do. Developers often create scripts for such tasks, and Shortcuts themselves are a form of scripting. Shortcuts can invoke scripts you already use. While MarkupEditor doesn't help you create a Shortcut, it does make managing a set of Shortcuts to use with MarkupEditor very easy. And, once you identify a Shortcut in the right side panel under *Tools*, you can run it from the `File>Run Shortcut` menu right inside the editor. Read more in the [Shortcuts](../side-panel/tools.md#shortcuts) section.

## AI Assistance

MarkupEditor doesn't aspire to be an editor that is tightly integrated with AI. It does, however, want to fold easily into your workflow. Today that workflow often includes using an AI assistant. 

Maybe you want to insert a table into your document based on data you have accessible in other documents. Once you enable AI assistants in Settings, you can say something like:

> *Using MCP, add a table comparing olddata.json with newdata.json at the selection point in the document I am editing.*

You can also ask your AI assistant to present *suggestions* in MarkupEditor. Suggestions show up as a set of accept/reject text blocks in your document, so you can review them individually. Read more in [AI Assistance](../ai-assistance/overview.md).
