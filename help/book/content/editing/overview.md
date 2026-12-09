---
title: Overview
section: editing
order: 1
helpanchor: ""
description: An overview of how editing works.
---

# Overview

MarkupEditor aims to be a great editor, not just an editor for Markdown. The experience should feel comfortable and natural. Your muscle memory for macOS-native hotkeys should all just work. Experienced hands at editing Markdown text should find that inline notations - like `#` at the beginning of a line to produce an `<H1>` header - should all just work. It you prefer to use a toolbar to access editing functionality, it's built-in and should feel as familiar as the one in your preferred word processing tool. Or, leave the toolbar hidden for a cleaner look. MarkupEditor behavior is highly customizable, as discussed in [Settings](../settings/overview.md).

Still, MarkupEditor's editing functionality centers on and is limited by Markdown itself - more specifically, [GitHub Flavored Markdown](https://github.github.com/gfm/). Markdown doesn't support underlined text, so neither does MarkupEditor. Markdown doesn't let you embed a table in a table, so neither does MarkupEditor.

There *are* some things Markdown allows that are *not* permitted in MarkupEditor. The primary one is arbitrary raw HTML. This is a kind of Swiss Army Knife for people when they hit a wall using Markdown text. Can't center a paragraph? No problem, just splat some HTML in with a (deprecated) `align="center"` attribute. Markdown allows it, right? Well, maybe, maybe not, because eventually your Markdown text is processed to produce HTML, and the HTML you splatted-in might not be allowed during processing (e.g., GitHub strips out `<script>` among other things) or even introduce security issues.

> **Note**: If you load Markdown into MarkupEditor that violates its rules, it will report the issue in the *Log* that is part of the right side panel. MarkupEditor will load the document, but it won't permit a violation of its own content rules.

## HTML and Metadata Front Matter

One of the things that makes Markdown so powerful is that it supports a concept of *front matter* - text at the front of a document that is treated specially. Front matter can be used to hold HTML and document metadata. We will be discussing these in more detail in the [Front Matter ](front-matter.md)section, because MarkupEditor supports editing them directly and they are important for many Markdown use cases.

## Plugins and Extensibility

Extensibility is a key tenet of MarkupEditor's design. For developers, this means they can add new ways to export documents and present code blocks without having to modify the production MarkupEditor product. These extensions to MarkupEditor are called *plugins*, and there are two flavors: *Exporters* and *Codeviews*. We will be discussing these in more detail in the [Plugins and Extensibility](plugins.md) section.

## Templates and Shortcuts

## AI Assistance

