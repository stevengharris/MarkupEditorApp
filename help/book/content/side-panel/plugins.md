---
title: Plugins
section: plugins
order: 2
helpanchor: ""
description: Plugins let you extend MarkupEditor.
---

# Plugins and Extensibility

Extensibility, from a technical perspective, is: the ability to add functionality to MarkupEditor without modifying the source code of the product. Functionality is extended using *plugins*, JavaScript modules that the editor loads in when it opens. Plugins take two forms:

* **Exporters** - Export the Markdown source into a different form.
* **Codeviews** - Render a `code block` in the document based on its contents and the type of code block it is identified as.

> **Note**: MarkupEditor has a native capability to export HTML and PDF, but support for other formats, like DocX and EPUB, are delivered as plugins.

The exporters you have installed show up in the `File>Export` menu. Codeviews are used whenever you put a code block in your document that is identified by the name of the codeview plugin. MarkupEditor comes with plugins to display [Mermaid](https://mermaid.js.org/) and [GeoJSON](https://geojson.io/) diagrams that are embedded in code blocks. For example, this Mermaid code block:

```mermaid
flowchart LR
    A[WYSIWYG Editor] --> B["?"] --> C[Profit]
```

renders as:

<img src="134133D1-9C32-40BC-B31E-7D6EFACC8171.png" width="2208" height="234">

## Creating a Plugin

You need a development environment and the MarkupEditor project installed on your local machine to create a new plugin. Consult the information in the plugins README.

Once you create a plugin, you can load it into the MarkupEditor and use it immediately. You can provide it to other people, too. If you create a plugin that you think would be broadly useful, you can submit a pull request to the project. Once accepted, your plugin will become part of the MarkupEditor project on GitHub and available in the plugin catalog that is visible inside of the MarkupEditor.

## Managing Plugins

Plugins are managed from the right side panel. Read more in the [TBD] side panel documentation.

> <img src="F90E8BAA-A46A-4735-95DA-14B0F44A6B1B.PNG" width="270" height="512">


