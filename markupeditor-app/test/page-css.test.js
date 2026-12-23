import { describe, it, expect } from 'vitest'
import { pageCssFrom } from '../src/page-css.js'

const sheet = (...rules) => ({ cssRules: rules.map(cssText => ({ cssText })) })

describe('pageCssFrom', () => {
  it('joins the rules of every sheet in order, then the style texts', () => {
    expect(pageCssFrom([sheet('p { margin: 0; }', 'h1 { x: y; }'), sheet('a { b: c; }')], ['em { d: e; }']))
      .toBe('p { margin: 0; }\nh1 { x: y; }\na { b: c; }\nem { d: e; }')
  })

  it('rewrites rules that name the shadow host to name the page', () => {
    expect(pageCssFrom([sheet(':host { display: block; }', ':host(.x) p { y: z; }')]))
      .toBe('html { display: block; }\nhtml p { y: z; }')
  })
})
