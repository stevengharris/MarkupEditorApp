# Metadata Front Matter

An internal codeview plugin that shows a document's YAML front matter as an editable block under a collapsible **Metadata** bar.

It ships inside the app's Resources and is marked `internal` in `package.json`, so it is not listed in the plugin catalog and users never install or remove it. The front matter appears in the editor as a code block with the language `metadata`, which is only valid as the first block in the document. The block is plain text you edit in place; there is no table view. The `markupeditor-plugin-kit/metadata` module supplies the language check.

See the [plugin developer documentation](../README.md) for the plugin contract, `package.json` metadata, building, and testing.
