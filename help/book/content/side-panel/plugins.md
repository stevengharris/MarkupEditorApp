---
title: Plugins and Extensibility
section: plugins
order: 2
helpanchor: ""
description: Plugins let you extend MarkupEditor.
---

# Plugins and Extensibility

Extensibility, from a technical perspective, is: the ability to add functionality to MarkupEditor without modifying the source code of the product. Functionality is extended using *plugins*, JavaScript modules that the editor loads in when it opens. Plugins take two forms:

* **Exporters** - Export the Markdown source into a different form.
* **Codeviews** - Render a `code block` in the document based on its contents and the type of code block it is identified as.

> **Note**: MarkupEditor has a native capability to export HTML (as a styled page or as the raw body) and PDF, but support for other formats, like DocX and EPUB, is delivered as plugins.

The exporters you have installed show up in the `File>Export` menu. Codeviews are used whenever you put a code block in your document that is identified by the name of the codeview plugin. MarkupEditor provides access to a catalog of plugins, including ones to display [Mermaid](https://mermaid.js.org/) and [GeoJSON](https://geojson.io/) diagrams and a Math plugin that renders equations, all from code blocks. For example, this Mermaid code block:

```mermaid
flowchart LR
    A[WYSIWYG Editor] --> B["?"] --> C[Profit]
```

renders as:

> <img src="134133D1-9C32-40BC-B31E-7D6EFACC8171.png" width="557" height="58">

when you have the Mermaid plugin installed. With the Math plugin installed, this [MathJax](https://www.mathjax.org)-based code block:

```math
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi} \qquad \sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
```

renders as:

> <img src="F987DAA3-7DD3-4D91-A99C-06B2B4DD32DD.png" width="227" height="39">

## Exporting HTML

MarkupEditor exports HTML in two forms, both in the `File>Export` menu:

* **HTML Page** is a complete page that looks in a browser the way the document looks in MarkupEditor, with the editor's styles built in. Open it in any browser, send it to someone, or put it on a web server. HTML at the start of the document is written as HTML instead of as a code block, and each Mermaid diagram or equation is drawn as an image when the plugin for it is installed. Other code blocks, including GeoJSON maps, stay as code. The save panel's *Embed local images* checkbox starts checked, so the page stands alone wherever you save it.
* **HTML Raw** is only the document body, with no styles and no `<html>` wrapper, so it suits pasting into another page or processing with other tools. Code blocks, including Mermaid and Math, stay as code blocks. *Embed local images* starts unchecked, so images stay links to the image files, which must then stay where the HTML can find them.

The `markup export` command offers the same choice. `markup export --format html` writes the raw form, and adding `--styled` writes the page. See the [Command Line Interface](../cli/overview.md) for the details.

## Managing Plugins

The right side panel *Plugins* area shows all of the plugins available from the MarkupEditor Plugins catalog. The catalog is hosted in the [MarkupEditor repository](https://github.com/stevengharris/MarkupEditorApp), so if you are unable to reach the repository, the catalog will not be available.

The plugins are divided into two collapsible groups: *Codeviews* and *Exporters*. Each plugin shows a version number, whether it is installed or not, a description, and the plugin author. There is a link to the plugin source code. An installed plugin shows a button that lets you *Uninstall* it; an uninstalled plugin shows an *Install* button. Plugins with updates available also show an *Update* button. 

> **Note**: Plugins are *not* updated when you update MarkupEditor either automatically or manually. You should check occasionally for updates. Release Notes (available from `MarkupEditor>About`) should also call out plugin updates.

> <img src="90095285-CF3B-4EA5-ACE5-2FD957E18E78.PNG" width="338" height="588">

### Adding New Plugins

Plugins are JavaScript modules - essentially a JavaScript file with some information at the front that helps identify it properly as a MarkupEditor plugin. You can create a plugin yourself, or someone might provide one to you. Add an exporter plugin using the `+` in the *Exporters* section label. Add a codeview plugin using the `+` button in the *Codeviews* section label.

A standard file chooser will be presented. Select the plugin .js file. When you select the plugin file, it will be installed immediately. For example, a Mermaid diagram will show up as source code in a "normal" code block until you install the Mermaid codeview plugin. As soon as you install it, the block is rendered as a diagram. If you uninstall the plugin, the code block will go back to displaying source only.

When you add or install an exporter plugin, it will show up by name in the `File>Export` menu.

Plugins have certain requirements as outlined in the [plugins/README.md](https://github.com/stevengharris/MarkupEditorApp/blob/main/plugins/README.md) file in the repository. 

## Creating a Plugin

You need a development environment and the MarkupEditor project installed on your local machine to create a new plugin. Consult the information in [plugins/README.md](https://github.com/stevengharris/MarkupEditorApp/blob/main/plugins/README.md).

Once you create a plugin, you can load it into the MarkupEditor and use it immediately. You can provide it to other people, too. If you create a plugin that you think would be broadly useful, you can submit a pull request to the project. Once accepted, your plugin will become part of the MarkupEditor project on GitHub and available in the plugin catalog that is visible inside of the MarkupEditor.
