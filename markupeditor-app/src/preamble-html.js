const isCode = (element, language) =>
  element?.tagName === 'PRE' && element.children.length === 1
  && element.firstElementChild.tagName === 'CODE'
  && element.firstElementChild.classList.contains(`language-${language}`)

/**
 * Write the HTML-preamble block as the HTML it holds. The editor shows the HTML that opens a Markdown file as
 * a code block; on a page it should be that HTML. The preamble is the html code block that opens the document,
 * or follows the metadata block.
 *
 * @param {string} html - the document body as HTML
 * @returns {string} the HTML with the preamble block replaced by its content
 */
export function exposePreamble(html) {
  const div = document.createElement('div')
  div.innerHTML = html
  let block = div.firstElementChild
  if (isCode(block, 'metadata')) block = block.nextElementSibling
  if (!isCode(block, 'html')) return html
  const content = document.createElement('template')
  content.innerHTML = block.firstElementChild.textContent
  block.replaceWith(content.content)
  return div.innerHTML
}
