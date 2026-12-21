---
title: General Settings
section: general
order: 2
helpanchor: ""
description: The General tab of MarkupEditor settings.
---

# General Settings

The *General* settings area covers *Editing* settings, settings related to *Updates*, and how (and whether) to connect to AI assistants.

## Editing

For most macOS and iOS editing tools, the default is to correct spelling while you type and to provide inline predictive text. On macOS, having *Spelling* on will cause a small popup to appear next to a word that has been flagged as misspelled. *Predictive text* shows up as light text in front of the selection point, as macOS attempts to predict what you are typing. Both of these features can be real time savers if you are used to them. Some people find them to be super annoying and turn them off immediately.

*Writing tools* are fairly new to macOS. They let Apple Intelligence operate on selected text for things like proofreading, typically using the context (aka popup) menu to invoke those operations. If you turn the writing tools off, the context menu will not show the options. [Also, see <https://github.com/stevengharris/MarkupEditorApp/issues/68>.]

Most people find a "reasonable width" document to be easier to read. MarkupEditor presents the document being edited in a centered column and limits its width to the value you set in *Document width*. If you open the right side panel, it stays within the window boundaries and reduces the width available for document editing.

Once you have MarkupEditor installed, you will probably want to use it as your default app for Markdown. This would typically default to TextEdit on macOS, although if you have Xcode installed, it probably defaults to Xcode. You can easily set MarkupEditor as the default app by selecting the check box in *Editing* settings. Then when you double-click on a `.md` file in Finder (or invoke `open` at the command line), MarkupEditor will open on the file. If you change your mind later, MarkupEditor warns you that the default will revert to TextEdit.

## Updates

The *Updates* area shows you the version of MarkupEditor you are using and allows you to connect to <https://markupeditor.app> to take advantage of in-app updates if you have a paid subscription.

<img src="606D7A28-BB13-44D0-8232-14411D610C1B.PNG" width="534" height="455">

When you press the connect button, you will be asked for an email address to connect to your account on the markupeditor.app site.

<img src="0AE55C0C-E848-4C64-982C-A0674AB2D484.PNG" width="534" height="456">

If you don't have an account on the site, you should [subscribe](https://markupeditor.app/downloads) first. You can sign up for a free account and receive important information about MarkupEditor releases, but automatic and in-app updates are only available for subscribers.

<img src="812DF63E-AAFB-4D2B-A9B3-4A5F8F40A26A.PNG" width="545" height="465">

Once you connect, the *Updates* section shows you the account/email address you signed up with, and whether it is active. You can choose to just check for updates or install updates automatically. If you turn off automatic updates, you can check manually using the button provided.

## Assistants

The *Assistants* area starts out with a single checkbox: *Allow assistants to connect*. Until you check the box, MarkupEditor does not expose a connection to AI assistants. 

You can, of course, ask your AI assistant to edit a file you edited (and saved) using MarkupEditor. In fact, if you do that, then MarkupEditor will update as the file changes, so this mode of interaction can be useful. If you want a closer connection - for example, to have the AI assistant work with the document you are in the middle of editing, or to interact with *suggestions* from the AI assistant - then MarkupEditor is able to connect via Model Context Protocol. When your AI assistant tries to connect, you will be prompted to approve the connection.

When you check *Allow assistants to connect*, MarkupEditor adds a "sparkle" button in the application toolbar both to remind you and to give you quick access to this area of Settings. You can turn off AI assistant access at any time by unchecking the box. Here is what the *Assistants* area looks like after you check *Allow assistants to connect*:

<img src="1C4ECA5D-8471-4D80-A2DB-1052960C444C.PNG" width="540" height="387">

The *Images* section will, by default, restrict the AI assistant from adding images that reference external URLs. If your AI assistant inserts an image URL like `https://badsite.com/evil.png?get-em`, then when MarkupEditor attempts to load the image (as it does automatically), this URL could cause bad things to happen. Perhaps worse, you could send the document to your friends and cause bad things to happen to them. You can decide whether you trust your AI assistant to avoid this scenario; otherwise, it will insert text that tells you where to find the image yourself.

The *Programs* section lists all of the AI assistant programs that have attempted to connect and whether, when prompted, you allowed *reading and editing* or *reading only* access. (Above you can see Claude Code has been allowed read+edit permission.) If you refused the connection, it shows up in the list also, so you can see it. The yellow area above shows the path to the AI assistant program, to help you identify exactly which one connected. For example, a development version of MarkupEditor run from Xcode will have a different path than one you installed. You can remove connections at any time with the *Remove* button.

The *Register* section helps you register MarkupEditor's MCP server with your AI assistant. Registering tells an AI assistant how to start [MarkupEditor's command line tool](../cli/overview.md), so it can work with your open document. The pink area above shows the full path to the MarkupEditor command line tool, which actually resides inside of the `MarkupEditor.app` package. For Claude Code, paste the copied command into a terminal; it makes MarkupEditor available via MCP in every folder you use Claude in. For other assistants that support MCP servers: add the copied JSON to their MCP configuration. Each program still asks for your approval the first time it connects.

### Troubleshooting

The MarkupEditor MCP server provided via the CLI should provide reasonable help when your AI assistant is having issues. For example, if you were using an AI assistant and then update MarkupEditor, you might need to reconnect from the AI assistant (using `/mcp` in Claude, for example). If you haven't enabled AI assistance at all, you might get a message like this:

> I couldn't reach MarkupEditor, so nothing has been added to your document. It isn't listening for MCP connections.

> Start MarkupEditor if it isn't running, and check that **Assistants** is turned on in its settings. Then, with the document open, tell me to go ahead.

To state the obvious for AI users: ask the AI assistant if you are having issues. It's the new [RTFM](https://en.wikipedia.org/wiki/RTFM)!
