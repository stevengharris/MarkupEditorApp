---
title: CLI Overview
section: overview
order: 1
helpanchor: ""
description: Overview of the MarkupEditor Command Line Interface (CLI).
---

# CLI Overview

MarkupEditor's packaged install includes the `markup` Command Line Interface (CLI) tool. Here is the top-level `markup --help`:

```
USAGE: markup [--version] [<file>]
       markup export --format <html|pdf|exporter> [--images <link|embed>] [--styled] [--output <path>] [--force] <file>
       markup orphans [--delete] <file> [<image> ...]       
       markup mcp [--socket <path>]

OPTIONS:
  -h, --help              Show help information.

SUBCOMMANDS:
  open (default)          Open a file in MarkupEditor.
  export                  Convert a Markdown file to HTML, PDF or the format of
                          an installed exporter.
  mcp                     Run an MCP server on stdin/stdout that lets an
                          assistant work with the document open in MarkupEditor.

  See 'markup help <subcommand>' for detailed help.
```

The CLI is particularly useful when you are writing shell scripts that use MarkupEditor.

A few things to note:

1. MarkupEditor is sandboxed. Commands that talk to the running app, such as `markup mcp`, read the app's container, and macOS may refuse permission unless the process that launched `markup` is allowed. In a Shortcut you may see "Shortcuts would like to access data from other apps". From a terminal, macOS may refuse without asking.
2. The CLI and installed MarkupEditor will have the same version. Developers should be aware that it's easy when building MarkupEditor from source to end up with a different version that is invoked from the installed `markup` command versus their development version.

Let's go through some of the CLI features, from the top down.

## Opening a Markdown File

At the command line, just type:

```bash
markup <filename.md>
```

If, in `Settings>General>Editing`, you enabled `Open with MarkupEditor` for Markdown files, which sets MarkupEditor to be the default for `.md` files, then plain old:

```bash
open <filename.md>
```

will do the trick. Similarly, double-clicking on a `.md` file in Finder will do the same.

## Exporting

 You can invoke any of the exporters you have installed in MarkupEditor directly from the command line.

```
markup export --format <html|pdf|exporter> [--images <link|embed>] [--styled] [--output <path>] [--force] <file>    
```

* **format** specifies the output type to be produced. HTML and PDF are always available, but you can specify the name of any of the exporters you have installed in MarkupEditor.
* **images** applies to HTML output. With the default, `link`, local images stay relative links to the image files, so those files must be kept alongside the exported file, as MarkupEditor itself expects images to sit beside the Markdown document. With `embed`, the image data is inlined as data URIs, so the exported file stands alone. Only images in the Markdown file's folder or below it are embedded; any others are skipped with a warning. PDF and exporter output always embed images, whatever this option says.
* **styled** applies to HTML output. By default, HTML is only the document body. With `--styled`, it is a complete page that carries the editor's styles, so it looks in a browser as the document does in MarkupEditor. Combine it with `--images embed` for a file that stands alone.
* **output** lets you place the exported content into a specific file. A value of `-` goes to `stdout`.
* **force** causes output to overwrite an existing file; otherwise `markup` reports a failure if the output file exists.

## Orphans

When you insert a local image, MarkupEditor saves it in the same folder as your document. If you later delete the image from the document, or delete the document itself, the image file stays behind. An *orphan* is an image file in a folder that no Markdown file in that folder references. The `orphans` command finds them and, if you ask, moves them to the Trash.

```
markup orphans [--delete] <file> [<image> ...]
```

* **file** is any Markdown file in the folder you want to check. The command looks at every Markdown file in that folder, not its subfolders, and counts an image as referenced if any of them displays it. A link to an image, such as `[text](image.png)`, does not count as a reference.
* With no other arguments, `markup orphans` prints the path of each orphaned image, one per line, and prints nothing if there are none. It never changes anything.
* **delete** moves images to the Trash instead of deleting them permanently. Name the images after the file, or pipe their paths in on standard input, one per line. A file you name that is not an orphan is left alone, with a warning.

For example, list the orphans, then trash one of them:

```bash
markup orphans notes.md
markup orphans --delete notes.md old.png
```

To trash every orphan at once, pipe the list back in. Check the list first, because this moves all of them to the Trash:

```bash
markup orphans notes.md | markup orphans --delete notes.md
```

If any Markdown file in the folder cannot be converted, the command fails and lists or deletes nothing, so a problem in one document cannot cause images it uses to be trashed.

## MCP

The CLI can run a [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server that lets an AI assistant such as Claude read and edit the document open in MarkupEditor.

```
markup mcp [--socket <path>]
```

* **mcp** runs the server on `stdin` and `stdout`, so you normally don't run it by hand. Your AI assistant starts it and communicates with it directly. MarkupEditor must be running with Assistants turned on, because the server forwards requests to the app, and you are asked to allow each program before it gets any access.
* **socket** is the path of the control socket the server uses to reach MarkupEditor. By default the socket is in the app's container, so you only need this if yours is somewhere else.

If MarkupEditor is closed or Assistants is turned off, your AI assistant still sees the tools, and calling one tells it what you need to turn on. Refer to the [Settings section on AI Assistance](../settings/general.md) for how to connect your AI assistant, and to the [AI Assistance Overview](../ai-assistance/overview.md) for the tools it can use.