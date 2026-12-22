---
title: Templates and Shortcuts
section: tools
order: 3
helpanchor: ""
description: Manage templates and shortcuts in MarkupEditor.
---

# Templates and Shortcuts

*Templates* are just Markdown documents that give you a leg up by providing metadata or other front matter, pre-filled sections, and so on. They are particularly useful when you create the same kind of document often - like a blog post or a page for a Help book like you are reading. They often include directions for writing the document.

*Shortcuts* are a [standard macOS feature](https://support.apple.com/guide/shortcuts-mac/intro-to-shortcuts-apdf22b0444c/mac) that helps automate tasks. You may already use Shortcuts. MarkupEditor lets you identify Shortcuts that should be exposed inside of MarkupEditor via the `File>Run Shortcut` menu. When MarkupEditor runs a Shortcut, it passes the path to the document you are editing, so you can write logic or scripts to process the document in some way.

Templates and Shortcuts often work together. For example, a blog post template might include metadata used by the Shortcut that posts it to your blog. It's hard to remember the metadata requirements, but they will already be presented to you in the template, which can also include instructions as to how to fill them out. Similarly, it's hard to remember the steps to publish a blog post. You might encapsulate those steps in a script of some kind. In fact, you might already have scripts you rely on. A Shortcut makes it simple to wrap a script or weave scripts together.

## Templates

Because a template is just a Markdown document, it's as simple to create a template as it is to create any document. Just write the document and choose `File>Save as Template`. Unlike a simple Markdown document, a template is saved and managed directly by MarkupEditor in a folder that contains the document and any local images it uses.

> <img src="2F74A590-16AD-4155-A3DF-509FA1B43F9F.PNG" width="313" height="165">

Give your template a name and a description so it will be easy to locate in the right side panel *Tools area.*

### Managing Templates

The right side panel *Tools* area shows a collapsible *Templates* section listing the templates you have installed with a header like this:

> <img src="8E410589-F14D-4CD6-B498-C1265BA9C3EF.PNG" width="329" height="25">

Add an existing document or template folder to the list using the `+` button. You will be presented with a standard file picker whose header says "Choose a Markdown file, or a folder with a Markdown file and the files it refers to." Remember, a template is saved in a folder along with any local images it uses, so the file picker lets you choose a folder or just the document. An *Add template* dialog will be presented similar to the Save as Template dialog shown above.

To delete a template, select it from the list, use the `-` button, and then confirm your choice.

When you select a template in the list, it shows an *Edit* button. Select that button to edit the template. Save your changes when you are done.

## Shortcuts

The right side panel *Tools* area shows a collapsible Shortcuts section listing the Shortcuts you have set up to access from the `File>Run Shortcut` menu.

> <img src="E5DDFDC0-AF82-4813-A422-B4B16B4E7B81.PNG" width="318" height="25">

You can only add a Shortcut that already exists. When you press the `+` button, you will be presented with a list of available Shortcuts. The list includes expandable folders from your Shortcuts collection. Ones you have already installed in MarkupEditor are disabled. When you select a Shortcut to add, MarkupEditor puts its name in the list. The names in the list are available from the `File>Run Shortcut` menu.

To delete a Shortcut, select it from the list, use the `-` button, and confirm your choice. MarkupEditor tells you that deleting a Shortcut from MarkupEditor has no impact on your actual Shortcuts. It just removes its name from the list and the menu.

### Setting Up a Shortcut

When MarkupEditor runs a shortcut, it passes the full path of the file you are editing to the Shortcut. Let's create an *Echo* Shortcut that echoes back the file passed to the Shortcut. We will use a *Run Shell Script* task like this:

> <img src="466B21D6-F19B-4F86-9FF8-D44575281A7C.PNG" width="454" height="162">

MarkupEditor checks the return status on the Shortcut, so we need to echo that back at the end of the script. 

> **Note**: A script that exits non-zero is reported as failed with its exit code, but Shortcuts discards what is printed. To keep the output of a failure for MarkupEditor, we need to use `echo exit=<the exit code>` as the last line, and then end the script with `exit 0`.  This is a limitation of Shortcuts that we are working around to make them play nicely with MarkupEditor. 

For this simple example, we could just do:

```bash
echo "You are editing ${1:-an untitled document}"
code=$?
echo "exit=$code"
exit 0
```

For a script that does something less trivial, it might look more like:

```bash
out="$(some-command "$1" 2>&1)"
code=$?
echo "$out"
echo "exit=$code"
exit 0
```

The info button next to the *Shortcuts* header label provides some description and access to a sample script and Shortcut for echoing document content in your browser. That script provides more comments about script construction and the use of the `markup` CLI.

### Scripting with the MarkupEditor CLI

What if you want to script using the Markdown or the exported form of the document you are editing? The [MarkupEditor CLI](../cli/overview.md) (`markup` at the command line) is installed along with the MarkupEditor app. It can provide access to the Markdown contents or any of the exporters you have installed, as well as HTML and PDF forms which are always available.

Refer to the Command Line Interface for more details. But, to give you a flavor, the HTML contents can be echoed to a file (`$file`) using:

```bash
markup export --format html --styled --images embed --output "$file" "$1" 2>&1
```

Here the `--styled` option makes the HTML a complete page that looks in a browser as the document does in MarkupEditor, and the `--images` option transforms any local image references in the Markdown into HTML data elements so that they show up in HTML output without moving the files around.

[Read more](../cli/overview.md) about the other handy features available in the CLI.