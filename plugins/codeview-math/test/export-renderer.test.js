import { describe, it, expect } from 'vitest'
import { MU } from 'markupeditor'
import '../src/mathplugin.js'

describe('diagram renderer registration', () => {
  it('registers a math renderer on MU for the exporters', () => {
    expect(MU.diagramRenderers.math('x^2')).toMatch(/^<svg [^>]*viewBox="0 0 [\d.]+ [\d.]+"/)
  })
})
