# MarkupEditor Help

MarkupEditor Help was written by a human using MarkupEditor and organized in the `help/book` folder. The book organization and its build process is basically the same as outlined by Amy Worrall in her excellent article [Building Mac app Help Books](https://www.amyworrall.com/blog/building-mac-app-help-books). There are some changes here compared to her article. This README provides the detail of how the MarkupEditor Help book is produced using MarkupEditor.

## Help Book Process Overview

The Help book is generated from the Markdown in `help/book` using scripts held in the `help/scripts` folder. The build process produces a `build/help/MarkupEditor.help` package that under the covers contains HTML produced from the Markdown. The process at a top-level is:

1. Edit pages in the MarkupEditor.
2. Build the Help book using a script that uses `node` to assemble the contents.
3. Build the MarkupEditorApp target in Xcode, which puts the Help book in the app's resources.
4. Reload the Help book using a script, forcing the new contents to be cached.
5. From the running MarkupEditor, open Help.

See the [Content Layout](#content-layout) section for details of how the Help book contents is structured into sections and pages. Each Markdown file contains required metadata front matter discussed in [Front Matter](#front-matter). 

The scripts and node app are kept in the `help/scripts` directory:

| Script | Description |
| --- | --- |
| build.js | A `node` app that processes the contents to produce the Help book. Under the covers, the app uses the MarkupEditor to convert Markdown to HTML, so what you have seen and edited in the MarkupEditor will be what is in the Help book. |
| copy-book.sh | Used in a script build phase in the MarkupEditorApp target in Xcode to copy the existing `build/help/MarkupEditor.help` into the app bundle and make sure it is up-to-date. |
| shortcut-build.sh | Can be used from a Shortcut to run `node build.js --dev` to build the Help book. The currently open page is passed as an argument, which serves to locate the help book contents overall. |
| reload-help.sh | Restarts the help daemon multiple times so that Help>MarkupEditor shows the book you just built. |

I use a `Build HelpBook` Shortcut that runs `shortcut-build.sh` and a `Reload Help Shortcut` to run `reload-help.sh`. You can run these scripts yourself, but creating Shortcuts for them makes it simple to invoke them from the `File>Run Shortcut` menu without leaving the editor. The Shortcuts are not in the repository because they depend on where you place the MarkupEditorApp repository.

## One-Time Shortcut Creation and Setup

I would like to refer you to the Help book for information on the Shortcuts integration in MarkupEditor, but until that gets written, here is how to set up the two I use.

### Shortcut Creation

First, create the two Shortcuts using the Shortcuts app. Each is one Run Shell Script action:

| Shortcut | Description |
| --- | --- |
| `Build HelpBook` | **Shell**: bash<br>**Script**: `/bin/sh /full/path/to/help/scripts/shortcut-build.sh "$1" --dev`<br>**Pass Input**: Shortcut Input |
| `Reload Help` | **Shell**: bash<br>**Script**: `/bin/sh /full/path/to/help/scripts/reload-help.sh`<br>I precede the script with an alert to explain: "Reloading Help requires restarting helpd for this app and then opening Help once to start indexing. The script leaves Help open until helpd logs that its cache has been reset, and then closes it. The script times out after 60 seconds if needed. Afterward, open Help again from the app to see the revised book." |

If you have lots of Shortcuts, I recommend you place these in a separate MarkupEditor folder, so you can add more later. This will also make them easier to find in the next step.

### Expose Shortcuts in MarkupEditor

Open the right side panel and select the Tools tab. In the Shortcuts section at the bottom, select the + button. You will be presented with a list of all the Shortcuts you have defined. Folders can be expanded, so if you added a MarkupEditor folder, you will see it there. Select the `Build HelpBook` Shortcut, and the repeat for the `Reload Help` Shortcut.

Once you have done this, the File menu will include them in its Run Shortcut submenu.

### Help Book Template



### Step 1 - Build the Help book



Help keeps its own copy of a book and does not notice an edit to a book with the same identifier. It serves the changed book only after `helpd`, the system's help daemon, has been restarted, Help has been opened once so a new `helpd` starts, and `helpd` has been restarted again. The Reload Help script does the restarting. To see an edit:

1. Build a development book: `node help/scripts/build.js --dev`, or run the Build Help book Shortcut (below) on the saved page.
2. Build and run the app from Xcode. A Debug build copies the book in. The app must be running for the next step.
3. Run the Reload Help script (below), from a terminal or as a Shortcut. It opens Help once and closes it again, which takes about 20 seconds for a small book.
4. Open Help > MarkupEditor Help from the app. The new book shows.

By hand, instead of step 3: run `killall helpd`, open Help (it will be empty or show the old book), run `killall helpd`again, close Help and reopen it.

`helpd` starts on demand, so `killall helpd` reports that no matching process was found when none is running. Restart it only after the app has launched; restarting it earlier, for example from a build, can leave Help unavailable. The app cannot restart `helpd` itself because it is sandboxed, and the build tooling never does, so the restarts are yours.

**The Shortcuts are not in the repository.** They run scripts with paths on your machine, so create them in the Shortcuts app and choose them in Tools > Shortcuts with the + button (see the Shortcuts help for the settings a script Shortcut needs). Each is one Run Shell Script action:

* Build Help book, with Pass Input set to as arguments: `/bin/sh /full/path/to/help/scripts/shortcut-build.sh "$1" --dev`
* Reload Help: `/bin/sh /full/path/to/help/scripts/reload-help.sh`. MarkupEditor must be running. The script restarts `helpd`, opens Help once so a new `helpd` starts indexing, waits until `helpd` logs that it has reset its cache (up to 60 seconds; set `HELP_WAIT` to change that), then restarts `helpd` and quits Tips, which hosts the Help window. It prints what it will do before it does it, and a Shortcut can begin with a Show Alert action saying the same.

`--dev` gives the book a new identifier each time and deletes the previous development books' entries from `~/Library/Caches/com.apple.helpd`. This does not make Help load the new book; the restart sequence above does. If Help does not show it, run the Reload Help script again, or run `node help/scripts/build.js --flush`, which clears Help's caches and also ends `helpd`. Never ship a book built with `--dev`: a release build refuses it.

## Authoring

Your Help book content should be organized as shown in [Content Layout](#content-layout). When you create a page, use File>New from template and select

## Content Layout

```
help/book/
  content/
    page.md             a top-level page
    assets/             assets, like images, shared by several pages
    section-name/
      _section.md       the section's title and order, front matter only
      page.md           a page in the section
      picture.png       an image used by pages in this folder
  template/
    page.html           the page shell: {{title}}, {{root}}, {{content}}
    style.css
    sidebar.js          builds the sidebar from toc.js
```

A section is a folder directly under `content/`. Do not name a section folder `build` or `scripts`; the repository's ignore rules would drop it. Folders inside a section are not supported. `content/assets/` is the one folder under `content/` that is not a section.

## Front Matter

Every page starts with Markdown metadata front matter: a block between two `---` lines. The MarkupEditor shows it as an editable code block labeled `Metadata`. Keys are one lowercase word.

| Key | Required | Meaning |
| --- | --- | --- |
| `title` | yes | The page title, shown in the sidebar and the window |
| `order` | yes | An integer. Pages sort by it within their section, sections by theirs; 2 comes before 10 |
| `section` | no | The folder name. The folder decides, so this key is not checked |
| `helpanchor` | no | A name the app can use to open Help at this page. It starts with a letter, uses only letters, digits, hyphens, underscores and periods, and is unique in the book. The build writes it into the page as `<a name="..."></a>`. An empty value means none |
| `description` | no | Read, not yet used |

`_section.md` holds only front matter, with `title` and `order`.

## Rules the Build Enforces

The build stops, naming the file (and the line for links and images), when:

* a page or `_section.md` has no `title` or no integer `order`, or the front matter has no closing `---`;
* a section folder has no `_section.md`;
* any folder at any depth under `help/book` is named `build` or `scripts`. The repository ignores those names, so the pages would silently never be committed;
* a link points to a page, or to a heading on a page, that does not exist;
* a local link is not to a `.md` page (a link to a folder, a query string or a file such as a PDF), because the target would not be in the book;
* an image does not exist, or is outside `content/`;
* the template is missing, lacks `<meta name="AppleTitle" content="MarkupEditor Help">`, or has a `<meta name="robots">` tag, either of which makes Help search find nothing;
* `hiutil` reports any problem while indexing.

## Not Enforced: Please Follow

* Front matter keys are lowercased silently, so `Title:` works, but write them lowercase.
* Do not use codeview blocks (e.g., Mermaid, GeoJSON). They come out as plain code blocks.
* Do not put raw HTML blocks in a page. MarkupEditor strips them, and the links inside them are not checked.

## Links and Images

Link to other pages with relative Markdown links, so the links work while you edit in MarkupEditor:

> <img src="3905E698-386B-45DB-9940-EE3DA32573ED.PNG" width="264" height="121">

The build changes `.md` to `.html` and checks the page and the `#heading`. A heading's id is made the way MarkupEditor makes it, so a `#heading` link written in the editor is the one the build checks. External addresses (`https:`) are left alone.

Put an image beside the page that uses it, or in `content/assets/` and link it as `../assets/picture.png`. The build copies the images each page uses into the book.

## Building

From the repository root:

```bash
node help/scripts/build.js
```

The result is `build/help/MarkupEditor.help`, a macOS bundle (a folder with a `Contents` folder inside) that holds the book. The Xcode copy phase copies it into the app at `MarkupEditor.app/Contents/Resources/MarkupEditor.help`. The repository does not commit `build/`.

```
build/help/
  MarkupEditor.help/               the Help book
    Contents/
      Info.plist                   book name, identifier, version, source hash, entry page
      Resources/
        en.lproj/
          pages/
            index.html             the entry page (HPDBookAccessPath)
            page.html              a top-level page
            section-name/
              page.html            a page in the section
          css/style.css
          js/sidebar.js
          images/                  the images the pages use, copied from the source
          toc.js                   the sidebar's sections and pages
          MarkupEditor.cshelpindex the Help search index, built by hiutil
```

`images/` appears only when a page uses an image.

Options:

| Option | Meaning |
| --- | --- |
| `--source <dir>` | Source folder, default `help/book` |
| `--out <dir>` | Output folder, default `build/help` |
| `--markup <path>` | The `markup` to convert with, default the one on `PATH` or `/usr/local/bin/markup` |
| `--revision <n>` | A second book on the same day: the version becomes `YYYYMMDD.n` |
| `--dev` | For development, give the book a new identifier and delete the previous development book entries from `~/Library/Caches/com.apple.helpd`. This does not make Help load the new book; use the `reload-help.sh` script for that. |
| `--flush` | Delete the Help caches and end `helpd`, `tipsd` and `Tips` |
| `--shortcut` | Print `exit=<n>` as the last line and exit 0, for a Shortcut |
| `--print-source-hash` | Print the hash of the source and exit |

Exit status: 0 on success, 1 for a problem in the book, 2 for a missing prerequisite (`markup`, `hiutil`, or Node outside `^24.15.0`) or a bad option.

The book's version is the build date, shown on its front page. The book records a hash of `help/book` and of `help/scripts/` (except its tests, `node_modules`, `copy-book.sh`, `reload-help.sh` and `shortcut-build.sh`). A release build of the app refuses a book whose hash differs from the source as it is now, so rebuild after any edit in `help/book/` or `help/scripts/`.

## Seeing an Edit in Help

Help keeps its own copy of a book and does not notice an edit to a book with the same identifier. It serves the changed book only after `helpd`, the system's help daemon, has been restarted, Help has been opened once so a new `helpd` starts, and `helpd` has been restarted again. The Reload Help script does the restarting. To see an edit:

1. Build a development book: `node help/scripts/build.js --dev`, or run the Build Help book Shortcut (below) on the saved page.
2. Build and run the app from Xcode. A Debug build copies the book in. The app must be running for the next step.
3. Run the Reload Help script (below), from a terminal or as a Shortcut. It opens Help once and closes it again, which takes about 20 seconds for a small book.
4. Open Help > MarkupEditor Help from the app. The new book shows.

By hand, instead of step 3: run `killall helpd`, open Help (it will be empty or show the old book), run `killall helpd` again, close Help and reopen it.

`helpd` starts on demand, so `killall helpd` reports that no matching process was found when none is running. Restart it only after the app has launched; restarting it earlier, for example from a build, can leave Help unavailable. The app cannot restart `helpd` itself because it is sandboxed, and the build tooling never does, so the restarts are yours.

**The Shortcuts are not in the repository.** They run scripts with paths on your machine, so create them in the Shortcuts app and choose them in Tools > Shortcuts with the + button (see the Shortcuts help for the settings a script Shortcut needs). Each is one Run Shell Script action:

- Build Help book, with Pass Input set to as arguments: `/bin/sh /full/path/to/help/scripts/shortcut-build.sh "$1" --dev`
- Reload Help: `/bin/sh /full/path/to/help/scripts/reload-help.sh`. MarkupEditor must be running. The script restarts `helpd`, opens Help once so a new `helpd` starts indexing, waits until `helpd` logs that it has reset its cache (up to 60 seconds; set `HELP_WAIT` to change that), then restarts `helpd` and quits Tips, which hosts the Help window. It prints what it will do before it does it, and a Shortcut can begin with a Show Alert action saying the same.

`--dev` gives the book a new identifier each time and deletes the previous development books' entries from `~/Library/Caches/com.apple.helpd`. This does not make Help load the new book; the restart sequence above does. If Help does not show it, run the Reload Help script again, or run `node help/scripts/build.js --flush`, which clears Help's caches and also ends `helpd`. Never ship a book built with `--dev`: a release build refuses it.
