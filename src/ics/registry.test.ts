import { describe, expect, it } from 'vitest'
import { CHIPS, getChip } from './registry'
import type { Levels } from './types'

describe('chip registry', () => {
  it('finds the chips, with unique ids, and looks them up by id', () => {
    const ids = CHIPS.map(c => c.id)
    expect(ids.length).toBeGreaterThan(0)
    expect(new Set(ids).size).toBe(ids.length)
    expect(getChip(ids[0])).toBe(CHIPS[0])
    expect(getChip('nope')).toBeUndefined()
  })

  it.each(CHIPS.map(c => [c.id, c] as const))('%s is a well-formed definition', (_id, c) => {
    expect(c.labels).toHaveLength(c.pins)
    const roles = [c.vcc, c.gnd, ...c.inputs, ...c.outputs]
    expect(new Set(roles).size).toBe(roles.length) // no pin has two jobs
    expect(roles.every(p => p >= 1 && p <= c.pins)).toBe(true)
    if ('evaluate' in c) {
      const inp = Object.fromEntries(c.inputs.map(p => [p, 0])) as Levels
      const out = Object.keys(c.evaluate(inp, {})).map(Number).sort((a, b) => a - b)
      expect(out).toEqual([...c.outputs].sort((a, b) => a - b))
    } else expect(typeof c.analyze).toBe('function')
  })
})
