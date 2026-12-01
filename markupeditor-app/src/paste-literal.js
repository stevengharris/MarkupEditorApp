import { MU } from 'markupeditor'

/**
 * Insert `text` at the selection exactly as written, never reading it as HTML. Each line becomes a paragraph,
 * except in a code block, which keeps the line breaks.
 *
 * @param {string} text
 * @returns {boolean} whether there was an editor to insert into
 */
export function pasteLiteralText(text) {
  const view = MU.activeView()
  if (!view) return false
  view.pasteText(text.replace(/\r\n?/g, '\n'))
  return true
}
