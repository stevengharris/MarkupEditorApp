import { describe, test, expect, afterEach, vi } from 'vitest'
import { installNativeImageDrag, installSmallImageDragPreview } from '../src/image-drag.js'

afterEach(() => { document.body.innerHTML = '' })

/** A selected image as the editor draws it: a container with a handle and the image, listening for mousedown. */
function selectedImage() {
  document.body.innerHTML = '<span class="resize-container"><span class="resize-handle resize-handle-se"></span><img src="a.png"></span>'
  const container = document.querySelector('.resize-container')
  const startResize = vi.fn()
  container.addEventListener('mousedown', startResize)
  return { container, startResize, handle: container.querySelector('.resize-handle'), image: container.querySelector('img') }
}

const press = (element, init = {}) =>
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, button: 0, ...init }))

describe('installNativeImageDrag', () => {
  test('a press on the body of a selected image does not start a resize', () => {
    const { image, startResize } = selectedImage()
    const remove = installNativeImageDrag(document)
    press(image)
    remove()
    expect(startResize).not.toHaveBeenCalled()
  })

  test('a press on a resize handle still starts a resize', () => {
    const { handle, startResize } = selectedImage()
    const remove = installNativeImageDrag(document)
    press(handle)
    remove()
    expect(startResize).toHaveBeenCalledTimes(1)
  })

  test('a press on an image that is not selected is left alone', () => {
    document.body.innerHTML = '<span><img src="a.png"></span>'
    const seen = vi.fn()
    document.querySelector('span').addEventListener('mousedown', seen)
    const remove = installNativeImageDrag(document)
    press(document.querySelector('img'))
    remove()
    expect(seen).toHaveBeenCalledTimes(1)
  })

  test('the press is not cancelled, so the browser can start its own drag', () => {
    const { image } = selectedImage()
    const remove = installNativeImageDrag(document)
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true, button: 0 })
    image.dispatchEvent(event)
    remove()
    expect(event.defaultPrevented).toBe(false)
  })

  test('removing the listener restores resizing from the image body', () => {
    const { image, startResize } = selectedImage()
    installNativeImageDrag(document)()
    press(image)
    expect(startResize).toHaveBeenCalledTimes(1)
  })
})

describe('installSmallImageDragPreview', () => {
  /** A dragstart on `image`, reporting what the drag was given as its preview. */
  function dragStart(image) {
    const setDragImage = vi.fn()
    const event = new Event('dragstart', { bubbles: true, composed: true })
    Object.defineProperty(event, 'dataTransfer', { value: { setDragImage } })
    image.dispatchEvent(event)
    return setDragImage
  }

  const imageOfSize = (width, height) => {
    document.body.innerHTML = '<span><img src="a.png"></span>'
    const image = document.querySelector('img')
    image.getBoundingClientRect = () => ({ width, height, top: 0, left: 0, right: width, bottom: height })
    return image
  }

  test('a large image is previewed at a small size with its proportions', () => {
    const image = imageOfSize(1000, 500)
    const remove = installSmallImageDragPreview(document)
    const setDragImage = dragStart(image)
    remove()
    expect(setDragImage).toHaveBeenCalledTimes(1)
    const [ghost, x, y] = setDragImage.mock.calls[0]
    expect(ghost.tagName).toBe('IMG')
    expect(ghost.getAttribute('src')).toBe('a.png')
    expect(ghost.style.width).toBe('64px')
    expect(ghost.style.height).toBe('32px')
    expect([x, y]).toEqual([32, 16])
  })

  test('a small image keeps the browser preview', () => {
    const image = imageOfSize(40, 30)
    const remove = installSmallImageDragPreview(document)
    const setDragImage = dragStart(image)
    remove()
    expect(setDragImage).not.toHaveBeenCalled()
  })

  test('the temporary preview image is removed after the drag starts', async () => {
    const image = imageOfSize(1000, 500)
    const remove = installSmallImageDragPreview(document)
    const ghost = dragStart(image).mock.calls[0][0]
    expect(ghost.isConnected).toBe(true)
    await new Promise(resolve => setTimeout(resolve, 20))
    remove()
    expect(ghost.isConnected).toBe(false)
  })

  test('removing the listener restores the browser preview', () => {
    const image = imageOfSize(1000, 500)
    installSmallImageDragPreview(document)()
    expect(dragStart(image)).not.toHaveBeenCalled()
  })
})
