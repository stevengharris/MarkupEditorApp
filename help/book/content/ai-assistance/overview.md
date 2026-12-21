---
title: AI Assistance Overview
section: overview
order: 1
helpanchor: ""
description: Overview of how to use AI assistance with MarkupEditor.
---

# AI Assistance Overview

Refer to the [Settings section on AI Assistance](../settings/general.md) for details on enabling AI assistance and connecting your AI assistant to a running MarkupEditor. It's possible to have multiple AI assistants connected. Once an assistant connects with your approval, interaction is initiated from the assistant. It helps to understand what *tools* MarkupEditor exposes for AI assistants.

## Editing Tools

MarkupEditor provides these tools to a connected AI assistant. The **Access** column shows whether a tool only needs to read your document or can also change it.

| Tool | What it does | Access |
| --- | --- | --- |
| `open_document` | Opens a Markdown file | Read-only |
| `get_document` | Reads the open document as a series of blocks, such as headings, paragraphs, lists, and tables | Read-only |
| `get_selection` | Reads the selected text and the block that holds it | Read-only |
| `select` | Moves the selection to show you a place in the document | Read-only |
| `propose_edits` | Suggests changes to text, which you accept or reject | Read-write |
| `list_suggestions` | Reports whether each suggestion is pending, accepted, rejected, or out of date | Read-only |
| `replace_blocks` | Adds, replaces, or deletes blocks directly | Read-write |
| `insert_image` | Inserts an image file at the selection | Read-write |
| `undo` | Undoes the last change, which can include your own typing | Read-write |
| `redo` | Redoes a change that was undone | Read-write |
| `save_document` | Saves the document to its existing file | Read-write |

The table above (lightly edited by a human) was provided by Claude in response to this prompt:

> In the currently open MarkupEditor, add a table or bulleted list summarizing the tools exposed by MarkupEditor for editing assistance via MCP.

Once you approve a connection, MarkupEditor retains your approval for the specific AI assistant and whether you approved read-only or read-write access. The assistant queries to determine what tools are available to it before every operation, so if you remove the connection or change it from read-write to read-only access, then the assistant respects the boundaries you have specified.

Generally your AI assistant will operate at a block level. So, a request like:

> Insert a sentence at the selection to describe...

will insert the sentence but will do so by replacing the block the selection point is in. If you want to undo after AI-assisted editing, you can ask your AI assistant to undo, or you can undo from the editor. Each change the assistant makes is undoable.

## Suggestions

When you ask for *suggestions*, the assistant will use the `propose_edits` tool. This tool causes MarkupEditor to display suggestions in the document along with an accept/reject button next to the changes. For example, Claude can review the text as it exists during editing (including unsaved changes) to look for typos:

> Review the document and suggest fixes for any typos.

The resulting suggestions look something like this:

> <img src="9F9CDD9C-07C9-4AE7-951E-6CC3F368E629.PNG" width="503" height="313">

The response should also help you to know how to work with the suggestions:

> Sent 6 suggestions. Return accepts the selected suggestion and moves to the next; Shift+Return rejects it and moves to the next. The Edit > Suggestions menu has more commands, with their shortcuts. The reason for each shows when you hover over it.


