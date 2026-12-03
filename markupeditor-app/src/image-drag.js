/**
 * Let a drag that starts on the body of a selected image move the image. The editor otherwise turns that drag
 * into a resize, which only suits touch screens. The resize handles still resize.
 *
 * @param {Document} root
 * @returns {() => void} removes the listener
 */
export function installNativeImageDrag(root) {
  const onMouseDown = (event) => {
    if (event.button !== 0) return
    const origin = event.composedPath()[0]
    if (origin?.nodeName !== 'IMG' || !origin.closest('.resize-container')) return
    // Stops the image's own resize listener. Not cancelled, so the browser starts the drag.
    event.stopPropagation()
  }
  root.addEventListener('mousedown', onMouseDown, true)
  return () => root.removeEventListener('mousedown', onMouseDown, true)
}

const PREVIEW_SIZE = 64

/**
 * Show a drag that starts on an image with a small preview of the image, instead of the image at full size, which
 * would cover the document it is being dragged into.
 *
 * @param {Document} root
 * @returns {() => void} removes the listener
 */
export function installSmallImageDragPreview(root) {
  const onDragStart = (event) => {
    const origin = event.composedPath()[0]
    if (origin?.nodeName !== 'IMG' || !event.dataTransfer) return
    const { width, height } = origin.getBoundingClientRect()
    const scale = PREVIEW_SIZE / Math.max(width, height)
    if (!(scale < 1)) return
    const preview = origin.cloneNode()
    preview.removeAttribute('class')
    preview.style.cssText = `position:fixed;top:0;left:0;pointer-events:none;width:${Math.round(width * scale)}px;height:${Math.round(height * scale)}px`
    const host = origin.getRootNode() instanceof ShadowRoot ? origin.getRootNode() : root.body
    host.appendChild(preview)
    event.dataTransfer.setDragImage(preview, Math.round(width * scale / 2), Math.round(height * scale / 2))
    // The browser has taken its snapshot by the next turn.
    setTimeout(() => preview.remove(), 0)
  }
  root.addEventListener('dragstart', onDragStart, true)
  return () => root.removeEventListener('dragstart', onDragStart, true)
}
