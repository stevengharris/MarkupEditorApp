---
title: Page Title
section: section-folder-name
order: 1
helpanchor: ""
description: One line saying what this page covers.
---

## Instructions

Fill in the metadata front matter above, write the page below, and delete this section and the horizontal rule below it before saving.

* **title**: Required. The page title, shown in the sidebar and the window.
* **section**: The name of the folder the page is saved in. The folder decides, so this key is not checked. Leave it out for a top-level page.
* **order**: Required. An integer. Pages sort by it within their section, so 2 comes before 10.
* **helpanchor**: Optional. A name for the page that the app can use to open Help at this page, such as from a dialog's Help button. It must start with a letter, use only letters, digits, hyphens, underscores and periods, and be unique in the book. Leave it empty if no part of the app opens this page directly.
* **description**: Optional.

Save the page in a section folder under `content/`, such as `docs/help/content/getting-started/my-page.md`. Each section folder needs a `_section.md` holding only `title` and `order` front matter. Folders inside a section are not supported.

Write the page in the editor, and follow these rules so the book builds:

* Link to other pages with relative Markdown links, such as `../other-section/page.md` or `page.md#heading`. The build produces a link to the corresponding `.html` from the `.md` and stops if the page or the heading you link to does not exist. A local link to anything other than a `.md` page is an error. External `https:` addresses are left alone.
* The MarkupEditor will place any local images you add in the same folder as the page. If you have shared assets in, for example, `content/assets/`, identify the image using a relative location like `../assets/picture.png`.
* Start the page with a `#` heading.
* Do not use codeview blocks such as Mermaid or GeoJSON, or raw HTML blocks. Codeviews come out as plain code blocks, and HTML is stripped.

---

# Page Title

Say in a sentence or two what this page helps the reader do.

## Section Heading

Explain the first thing the reader needs to know.

1. A step the reader takes.
2. The next step.

## Related

* [Another page](other-page.md)
