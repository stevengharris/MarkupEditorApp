---
title: Hotkey Settings
section: hotkeys
order: 4
helpanchor: ""
description: Map key combinations to MarkupEditor actions.
---

# Hotkey Settings

The only thing anyone can definitively say about hotkey assignments is that they will be wrong for someone. MarkupEditor's default hotkeys try to follow macOS conventions and common editing conventions, but at some point, that approach falls apart. The key combination to bold a word (⌘B) is easy, but what's the common convention for inserting a table? Thus, MarkupEditor tries to make it easy to see and change the default settings.

## Changing Hotkey Definitions

Hotkeys that don't map well to the toolbar areas (*Insert*, *Style*, and *Format*) are captured in the *Document* area. The content for each area should be self-explanatory. Here we will discuss the mechanics for changing the hotkey definitions.

<img src="82162E50-E5EC-40F5-81E7-80E7C4B3A3D6.PNG" width="531" height="569">

Let's show an example of changing a hotkey: *Toggle Source*. Maybe you're used to using `⌘/` for something else... "What were these MarkupEditor people thinking!?!?" you ask yourself. Fix it by selecting the `⌘/` button. You will see:

> <img src="FA2050DE-3983-409D-B519-9A4B660BA12B.PNG" width="275" height="34">

Now press the key combination you want to replace the default `⌘/`. Start with a "control" key like ⇧, ⌘, ⌥, or ⌃. End with a "normal" keyboard character. What you type shows up as you enter the keys until you press the normal keyboard character, at which point your change is recorded. MarkupEditor will try to keep you from making poor choices:

> <img src="120BFB4B-14A6-4C9C-8E40-9C4C5A4C9F59.PNG" width="284" height="224">

When you're done, you can change your mind by pressing the undo button that is placed on the right. The previously saved hotkey is restored, and the undo button gets replaced with a redo button if you press it.

> <img src="230252A0-0D14-44E6-BFF8-085061B969DE.PNG" width="314" height="29">

You can define multiple hotkeys for an action using the `+` button. MarkupEditor uses multiple hotkeys for indent/outdent to support both `⌘]` and `⌘>` for indent and `⌘[` and `⌘<`. The bracket style seems common in other editors, but the angle brackets might be more memorable for Markdown users.

> **Note**: Thanks to <https://github.com/sindresorhus/KeyboardShortcuts> for the nice utility to capture the shortcuts.


