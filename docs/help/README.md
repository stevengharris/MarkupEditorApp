# MarkupEditor Help source

The Help book is generated from the Markdown in this folder. Edit the pages in MarkupEditor itself, then build. Nothing in `build/` is committed.

## Layout

```
docs/help/
  README.md             this file; not part of the book
  content/
    page.md             a top-level page
    assets/             images shared by several pages
    section-name/
      _section.md       the section's title and order, front matter only
      page.md           a page in the section
      picture.png       an image used by pages in this folder
  template/
    page.html           the page shell: {{title}}, {{root}}, {{content}}
    style.css
    sidebar.js          builds the sidebar from toc.js
```

A section is a folder directly under `content/`. Folders inside a section are not supported. `content/assets/` is the one folder under `content/` that is not a section.

## Front matter

Every page starts with a block between two `---` lines. Keys are one lowercase word.

| Key | Required | Meaning |
| --- | --- | --- |
| `title` | yes | The page title, shown in the sidebar and the window |
| `order` | yes | An integer. Pages sort by it within their section, sections by theirs; 2 comes before 10 |
| `section` | no | The folder name. The folder decides, so this key is not checked |
| `description` | no | Read, not yet used |

`_section.md` holds only front matter, with `title` and `order`.

## Rules the build enforces

The build stops, naming the file (and the line for links and images), when:

* a page or `_section.md` has no `title` or no integer `order`, or the front matter has no closing `---`;
* a section folder has no `_section.md`;
* any folder at any depth under this folder is named `build` or `scripts`. The repository ignores those names, so the pages would silently never be committed;
* a link points to a page, or to a heading on a page, that does not exist;
* a local link is not to a `.md` page (a link to a folder, a query string or a file such as a PDF), because the target would not be in the book;
* an image does not exist, or is outside `content/`;
* the template is missing, lacks `<meta name="AppleTitle" content="MarkupEditor Help">`, or has a `<meta name="robots">` tag, either of which makes Help search find nothing;
* `hiutil` reports any problem while indexing.

## Not enforced: please follow

* Front matter keys are lowercased silently, so `Title:` works, but write them lowercase.
* Do not add an `anchor` key.
* Do not use codeview blocks (Mermaid, GeoJSON). They come out as plain code blocks.
* Do not put raw HTML blocks in a page. MarkupEditor strips them, and the links inside them are not checked.

## Links and images

Link to other pages with relative Markdown links, so the links work while you edit in MarkupEditor:

```
[Running a Shortcut](../shortcuts/run.md#running)
```

The build changes `.md` to `.html` and checks the page and the `#heading`. A heading's id is made the way MarkupEditor makes it, so a `#heading` link written in the editor is the one the build checks. External addresses (`https:`) are left alone.

Put an image beside the page that uses it, or in `content/assets/` and link it as `../assets/picture.png`. The build copies the images each page uses into the book.

## Building

From the repository root:

```bash
node helpbook/build.mjs
```

The result is `build/help/MarkupEditor.help`. Options:

| Option | Meaning |
| --- | --- |
| `--source <dir>` | Source folder, default `docs/help` |
| `--out <dir>` | Output folder, default `build/help` |
| `--markup <path>` | The `markup` to convert with, default the one on `PATH` or `/usr/local/bin/markup` |
| `--revision <n>` | A second book on the same day: the version becomes `YYYYMMDD.n` |
| `--dev` | A development book: see below |
| `--flush` | Delete the Help caches and end `helpd`, `tipsd` and `Tips` |
| `--shortcut` | Print `exit=<n>` as the last line and exit 0, for a Shortcut |
| `--print-source-hash` | Print the hash of the source and exit |

Exit status: 0 on success, 1 for a problem in the book, 2 for a missing prerequisite (`markup`, `hiutil`, or Node outside `^24.15.0`) or a bad option.

The book's version is the build date, shown on its front page. The book records a hash of this folder (except this README) and of `helpbook/` (except its tests, `node_modules`, `copy-book.sh` and `shortcut-build.sh`). A release build of the app refuses a book whose hash differs from the source as it is now, so rebuild after any edit here or in `helpbook/`.

## Seeing an edit in Help

Help keeps its own copy of a book and does not notice an edit to a book with the same identifier. To see an edit:

1. Build a development book: `node helpbook/build.mjs --dev`, or run the Build Help book Shortcut (below) on the saved page.
2. Build and run the app from Xcode. A Debug build copies the book in.
3. With the app running, restart `helpd`: run `killall helpd` in a terminal, or run the Restart Help daemon Shortcut (below) from File > Run Shortcut.
4. Open Help > MarkupEditor Help.

Step 3 has to come after the app has launched. Stopping `helpd` before the app launches leaves Help blank, and the app cannot do it itself because it is sandboxed. The build tooling never stops `helpd`, so this step is yours.

**The Shortcuts are not in the repository.** They run scripts with paths on your machine, so create them in the Shortcuts app and choose them in Tools > Shortcuts with the + button (see the Shortcuts help for the settings a script Shortcut needs). Each is one Run Shell Script action:

- Build Help book, with Pass Input set to as arguments: `/bin/sh /full/path/to/helpbook/shortcut-build.sh "$1" --dev`
- Restart Help daemon: `killall helpd`

`--dev` gives the book a new identifier each time and removes the previous development books from the Help cache. It stops no process: if Help does not show the new book, quit the Help viewer and open Help again, or run `node helpbook/build.mjs --flush`, which also ends `helpd`. Never ship a book built with `--dev`: a release build refuses it.
