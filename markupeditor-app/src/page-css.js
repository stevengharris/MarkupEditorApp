/** Rules written for the editor's shadow root that name its host; on a page the host is the document. */
function forPage(css) {
  return css.replace(/:host\([^)]*\)|:host/g, 'html')
}

/** The text of every rule in `sheets`, then every `styles` text, as the editor sees them, ready for a page's style element. */
export function pageCssFrom(sheets, styles = []) {
  const rules = []
  for (const sheet of sheets) {
    for (const rule of sheet.cssRules) rules.push(rule.cssText)
  }
  return forPage([...rules, ...styles].join('\n'))
}

/** The stylesheets of the active editor as css for a standalone page. */
export function pageCss() {
  const root = document.getElementById('markupeditor')?.shadowRoot
  if (!root) throw new Error('The editor is not loaded')
  const styles = [...root.querySelectorAll('style')].map(style => style.textContent)
  return pageCssFrom([...root.adoptedStyleSheets], styles)
}
