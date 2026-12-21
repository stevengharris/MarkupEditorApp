---
title: Front Matter
section: front-matter
order: 3
helpanchor: ""
description: What is Markdown front matter and how do you edit it?
---

# Front Matter

MarkupEditor supports two kinds of front matter:

1. **YAML metadata**: Metadata provides data about the document typically used by the backend system when processing Markdown into HTML.
2. **HTML**: While arbitrary HTML blocks are prohibited in MarkupEditor, you *can* put one at the top of the document. On GitHub, people typically use HTML front matter to show badges. For example, a badge often shows whether the current build is passing continuous integration tests.

## YAML Metadata

Many Markdown tools support metadata front matter written in YAML, with a `---` line at the top and bottom. In MarkupEditor, metadata front matter is labeled, and you can edit it directly.

<img src="B49C1BFE-D106-4CF9-9C82-DC5BE3F99C54.PNG" width="1546" height="284">

You can use the expand/collapse marker at the top to collapse the block if you don't want to see it as you edit.

The metadata can contain only text, and you cannot format the text (e.g., bold is disallowed). MarkupEditor does not validate the metadata as YAML, but it reports constructs it cannot handle, such as multi-line values, nested entries, or a line without a colon, as warnings in the Log. It does prevent you from inserting images, tables, and other non-text content into the block. (It's possible to paste content into the block that causes it to break into multiple blocks, but only the top block is treated as metadata.)

## HTML

This is the MarkupEditor HTML front matter rendered in the README.md:

<img src="92F4B29C-442C-4600-A5D4-FAFB73466ECB.PNG" width="1538" height="318">

It shows what appears on GitHub, so it's easy to make sure it looks like what you want. You can edit the HTML source directly in the document by pressing the Source tab:

<img src="CCC28307-CDC6-44F7-9924-7BA70FFABD84.PNG" width="1536" height="566">


