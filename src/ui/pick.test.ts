import { describe, expect, it } from 'vitest'
import { resolveClick } from './pick'

const hole = { id: 'b1:5a', x: 100, y: 100 }
const none = new Set<string>()

describe('what a click does', () => {
  it('starts a wire when it lands right on a free hole, even with a part drawn over it', () => {
    expect(resolveClick(hole, { x: 101, y: 100 }, none, 'p1')).toEqual({ wire: 'b1:5a' })
  })
  it('selects the part when the click is away from the holes, such as on its lead', () => {
    expect(resolveClick(hole, { x: 105, y: 100 }, none, 'p1')).toEqual({ select: 'p1' })
  })
  it('selects the part when it lands on the leg of a part, because that hole is taken', () => {
    expect(resolveClick(hole, { x: 100, y: 100 }, new Set(['b1:5a']), 'p1')).toEqual({ select: 'p1' })
  })
  it('starts a wire from a free hole the click is merely close to', () => {
    expect(resolveClick(hole, { x: 105, y: 100 }, none, null)).toEqual({ wire: 'b1:5a' })
  })
  it('does not start a wire from a taken hole, and deselects on empty board', () => {
    expect(resolveClick(hole, { x: 100, y: 100 }, new Set(['b1:5a']), null)).toEqual({ select: null })
    expect(resolveClick(null, { x: 0, y: 0 }, none, null)).toEqual({ select: null })
  })
})
