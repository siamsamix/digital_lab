// Whole circuits on the breadboard: chips, wires, switches and resistors together.
import { describe, expect, it } from 'vitest'
import { railId, terminalId } from '../core/breadboard'
import { addPart, addWire, emptyCircuit, type Circuit } from '../core/circuit'
import { dipPins } from '../core/parts'
import { simulate, type Sim } from '../core/simulate'
import { getChip } from './registry'

const t = (col: number, row: string) => terminalId('b1', col, row)
const R = (rail: number, i: number) => railId('b1', rail, i) // rail 0 carries 5 V, rail 1 carries ground
// A free hole in the same strip as pin k of the chip whose pin 1 is in column 10. i picks a different spare hole.
const pin = (k: number, i = 0) => (k <= 7 ? t(9 + k, 'ghi'[i]) : t(24 - k, 'dcb'[i]))
const w = (c: Circuit, a: string, b: string) => addWire(c, a, b, [], '#000000')
const part = (c: Circuit, kind: 'resistor' | 'switch', a: string, b: string) => addPart(c, kind, [a, b])
const run = (c: Circuit, inputs = {}, prev?: Sim) => simulate(c, inputs, getChip, prev)
const lastId = (c: Circuit) => c.parts[c.parts.length - 1].id
const icId = (c: Circuit) => c.parts.find(p => p.kind === 'ic')!.id

/** A supply on the rails, and a chip in columns 10 to 16 with its power pins wired. */
function bench(chip: string) {
  let c = addPart(emptyCircuit(), 'supply', [R(0, 0), R(1, 0)])
  c = addPart(c, 'ic', dipPins(t(10, 'a'), 14)!, { chip })
  c = w(c, pin(14), R(0, 1))
  return w(c, pin(7), R(1, 1))
}
const tie = (c: Circuit, k: number, level: 0 | 1) => w(c, pin(k, 2), R(level ? 0 : 1, 2))

describe('gates on the breadboard', () => {
  it('a NAND gate follows its truth table', () => {
    for (const [a, b, y] of [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]] as const)
      expect(run(tie(tie(bench('7400'), 1, a), 2, b)).levelOf(pin(3, 2))).toBe(y)
  })

  it('four NAND gates make an XOR', () => {
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
      let c = bench('7400')
      for (const [x, y] of [[3, 5], [3, 9], [6, 12], [8, 13]]) c = w(c, pin(x, 1), pin(y, 1))
      for (const [k, v] of [[1, a], [4, a], [2, b], [10, b]] as const) c = tie(c, k, v)
      expect(run(c).levelOf(pin(11, 2))).toBe(a ^ b)
    }
  })

  it('an SR latch made of two NAND gates remembers its state', () => {
    let c = bench('7400')
    c = w(c, pin(3, 1), pin(5, 1)) // Q feeds gate 2
    c = w(c, pin(6, 1), pin(2, 1)) // Q-bar feeds gate 1
    c = part(c, 'resistor', pin(1), R(0, 3)) // pull-up and switch to ground on each input
    c = part(c, 'switch', pin(1, 1), R(1, 3))
    const set = lastId(c)
    c = part(c, 'resistor', pin(4), R(0, 4))
    c = part(c, 'switch', pin(4, 1), R(1, 4))
    const reset = lastId(c)
    const state = (s: Sim) => [s.levelOf(pin(3, 2)), s.levelOf(pin(6, 2))]

    const s0 = run(c)
    expect(s0.errors).toEqual([])
    const s1 = run(c, { [set]: true }, s0)
    expect(state(s1)).toEqual([1, 0])
    const s2 = run(c, { [set]: false }, s1)
    expect(state(s2)).toEqual([1, 0]) // still set
    const s3 = run(c, { [reset]: true }, s2)
    expect(state(s3)).toEqual([0, 1])
    const s4 = run(c, { [reset]: false }, s3)
    expect(state(s4)).toEqual([0, 1]) // still reset
  })
})

describe('mistakes', () => {
  it('a chip without power does nothing and is marked', () => {
    let c = addPart(emptyCircuit(), 'supply', [R(0, 0), R(1, 0)])
    c = addPart(c, 'ic', dipPins(t(10, 'a'), 14)!, { chip: '7400' })
    const s = run(c)
    expect(s.ics[icId(c)]).toEqual({ powered: false, floating: [] })
    expect(s.levelOf(pin(3, 2))).toBeUndefined()
  })

  it('a floating input reads HIGH and is flagged once its gate is used', () => {
    let c = tie(bench('7400'), 1, 1) // pin 2 is left unconnected
    c = part(c, 'resistor', pin(3, 1), R(1, 5)) // the gate output goes somewhere
    const s = run(c)
    expect(s.levelOf(pin(3, 2))).toBe(0) // NAND(1, 1)
    expect(s.ics[icId(c)].floating).toEqual([2])
  })

  it('a pull-down resistor makes an input LOW, so it is not floating', () => {
    let c = tie(bench('7400'), 1, 1)
    c = part(c, 'resistor', pin(2, 1), R(1, 6))
    c = part(c, 'resistor', pin(3, 1), R(1, 5))
    const s = run(c)
    expect(s.levelOf(pin(3, 2))).toBe(1) // NAND(1, 0)
    expect(s.ics[icId(c)].floating).toEqual([])
  })

  it('two outputs wired together are an error on that net', () => {
    const err = run(w(bench('7400'), pin(3, 1), pin(6, 1))).errors.find(e => /Two outputs/.test(e.message))
    expect(err?.holes).toContain(pin(3, 2))
  })

  it('an output wired to 5 V while it is LOW is an error', () => {
    const c = w(tie(tie(bench('7400'), 1, 1), 2, 1), pin(3, 1), R(0, 7)) // NAND(1,1) = 0
    expect(run(c).errors.map(e => e.message)).toContain('An output is shorted to 5 V or ground')
  })

  it('a NOT gate wired to itself never settles, and says so', () => {
    const c = w(bench('7404'), pin(2, 1), pin(1, 1))
    expect(run(c).errors.map(e => e.message).join()).toMatch(/never settles/)
  })
})
