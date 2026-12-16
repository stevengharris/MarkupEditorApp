import { MU } from "markupeditor"

/** Where the selection is, in terms that show whether it sits between blocks or inside one. */
export function describeSelection(view) {
  const selection = view?.state?.selection
  if (!selection) return null
  const side = ($pos) => ({ pos: $pos.pos, depth: $pos.depth, parent: $pos.parent.type.name })
  return {
    type: selection.constructor.name,
    empty: selection.empty,
    anchor: side(selection.$anchor),
    head: side(selection.$head),
    docSize: view.state.doc.content.size,
  }
}

/**
 * An uncaught error reaches the host with only its message. Report the stack and the selection as well,
 * so an error such as a null range can be traced to the action that caused it.
 */
export function installErrorDetail(win = window) {
  win.addEventListener("error", (event) => {
    let info
    try {
      info = JSON.stringify({
        at: `${event.filename}:${event.lineno}:${event.colno}`,
        stack: event.error?.stack?.split("\n").slice(0, 8).join(" | "),
        selection: describeSelection(MU.activeView()),
      })
    } catch (failure) {
      info = `Detail could not be gathered: ${failure.message}`
    }
    // The host's log shows only the message, so the detail goes in it.
    MU.reportError("InternalDetail", `${event.message} ${info}`)
  })
}
