---
title: Section Title
order: 1
---

## Instructions

Fill in the metadata front matter above and delete this section. The build reads only the front matter of a section file.

* **title**: Required. The section's title, shown in the sidebar.
* **order**: Required. An integer. Sections sort by it, so 2 comes before 10. A section's order is independent of the order of the pages in it.

Save the file as `_section.md` in a new folder directly under `content/`, such as `docs/help/content/getting-started/_section.md`. The folder's name is the `section` value in the front matter of each page in it. Every section folder needs a `_section.md`, and folders inside a section are not supported. Do not name a folder `build` or `scripts`, or use `assets`, which holds images shared by several pages.
