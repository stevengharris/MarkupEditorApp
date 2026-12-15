# Math

Write equations in your MarkupEditor document using TeX, the notation used in mathematics and science writing.

An equation in your document is a code block whose language is `math`. Switch the block to **Equation** to see it typeset, and back to **Source** to edit it. The document stays plain Markdown, so the equation travels with your file.

````markdown
```math
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```
````

[GitHub](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/writing-mathematical-expressions) typesets `math` blocks the same way. Only blocks are typeset, not `$…$` math within a line of text.

## Using the Plugin

1. Add the **Math** plugin from the Plugins tab in the app's right side panel.
2. Add a code block and set its language to `math`.
3. Select the block and choose the **Equation** tab to see it. Choose **Source** to edit the text.

If the TeX has an error, the block stays on **Source** and the error is reported in the app's side panel. The [example document](https://github.com/stevengharris/MarkupEditorApp/blob/main/plugins/codeview-math/example.md) has several equations to try.

## Supported TeX

Typesetting is done by [MathJax](https://www.mathjax.org) with its `ams`, `amscd`, `bbox`, `boldsymbol`, `braket`, `cancel`, `cases`, `centernot`, `color`, `enclose`, `extpfeil`, `gensymb`, `mathtools`, `newcommand`, `textcomp`, `textmacros`, `upgreek` and `verb` extensions. A macro you define applies to the block that defines it. Commands that add links or styles to the page (`\href`, `\style`) and `\require` are not available, and neither is `mhchem`.

If you also have the DocX or EPUB exporter installed, equations are included in the exported file as images.

To use an equation elsewhere, right-click the block and choose **Copy Image**. It puts the equation on the pasteboard as a PNG, so it pastes into any app that accepts images.

## Privacy

MathJax and its fonts are bundled with the plugin. Typesetting does not use the network, and the text of your document is not sent anywhere.

MIT licensed. MathJax is licensed under Apache 2.0.
