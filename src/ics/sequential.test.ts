// Flip-flops and the adder on the breadboard, with the memory carried from one run to the next.
import { describe, expect, it } from 'vitest'
import { railId, terminalId } from '../core/breadboard'
import { addPart, addWire, emptyCircuit, type Circuit } from '../core/circuit'
import { dipPins } from '../core/parts'
import { simulate, type Sim } from '../core/simulate'
import { getChip } from './registry'

const t = (col: number, row: string) => terminalId('b1', col, row)
const R = (rail: number, i: number) => railId('b1', rail, i) // rail 0 carries 5 V, rail 1 carries ground
const w = (c: Circuit, a: string, b: string) => addWire(c, a, b, [], '#000000')
const part = (c: Circuit, kind: 'resistor' | 'switch', a: string, b: string) => addPart(c, kind, [a, b])
const run = (c: Circuit, inputs = {}, prev?: Sim) => simulate(c, inputs, getChip, prev)
const lastId = (c: Circuit) => c.parts[c.parts.length - 1].id

/** A supply, and a chip with pin 1 in column 10 and its power pins wired. p(k, i) is a free hole in pin k's strip. */
function bench(chip: string) {
  const def = getChip(chip)!
  const n = def.pins
  const p = (k: number, i = 0) => (k <= n / 2 ? t(9 + k, 'ghi'[i]) : t(10 + n - k, 'dcb'[i]))
  let c = addPart(emptyCircuit(), 'supply', [R(0, 0), R(1, 0)])
  c = addPart(c, 'ic', dipPins(t(10, 'a'), n)!, { chip })
  c = w(c, p(def.vcc), R(0, 1))
  c = w(c, p(def.gnd), R(1, 1))
  return { c, p }
}
/** A clock pin held high by a pull-up resistor, pulled low while a switch is closed. */
function clockSwitch(c: Circuit, hole: string, spare: string, rail: number) {
  c = part(c, 'resistor', hole, R(0, rail))
  c = part(c, 'switch', spare, R(1, rail))
  return { c, id: lastId(c) }
}

describe('flip-flops on the breadboard', () => {
  it('a D flip-flop with D wired to Q-bar divides the clock by two', () => {
    const b = bench('7474')
    const { p } = b
    let c = w(b.c, p(6, 1), p(2, 1)) // Q-bar to D
    c = w(c, p(1, 2), R(0, 2)) // CLR held high
    c = w(c, p(4, 2), R(0, 3)) // PRE held high
    const clk = clockSwitch(c, p(3), p(3, 1), 4)
    c = clk.c
    const q = (s: Sim) => s.levelOf(p(5, 2))
    let s = run(c)
    expect(q(s)).toBe(0)
    for (const expected of [1, 0, 1]) {
      s = run(c, { [clk.id]: true }, s) // pressing makes the clock fall: nothing happens
      expect(q(s)).toBe(expected ^ 1)
      s = run(c, { [clk.id]: false }, s) // releasing makes it rise: Q toggles
      expect(q(s)).toBe(expected)
    }
  })

  it('two J-K flip-flops make a binary counter, counting on each button press', () => {
    const b = bench('74112')
    const { p } = b
    let c = b.c
    for (const k of [2, 3, 4, 15, 12, 11, 10, 14]) c = w(c, p(k, 2), R(0, 2)) // J, K, PRE and CLR held high
    c = w(c, p(5, 1), p(13, 1)) // flip-flop 1's Q clocks flip-flop 2
    const clk = clockSwitch(c, p(1), p(1, 1), 4)
    c = clk.c
    const count = (s: Sim) => (s.levelOf(p(9, 2)) as number) * 2 + (s.levelOf(p(5, 2)) as number)
    let s = run(c)
    expect(count(s)).toBe(0)
    for (const expected of [1, 2, 3, 0, 1]) {
      s = run(c, { [clk.id]: true }, s) // pressing makes the clock fall: that is the counting edge
      expect(count(s)).toBe(expected)
      s = run(c, { [clk.id]: false }, s) // releasing changes nothing
      expect(count(s)).toBe(expected)
    }
  })
})

describe('the adder on the breadboard', () => {
  function sum(a: number, bIn: number, carryIn?: 0 | 1) {
    const { c: c0, p } = bench('74283')
    let c = c0
    const tie = (k: number, bit: number) => { c = w(c, p(k, 2), R(bit ? 0 : 1, 2)) }
    ;[5, 3, 14, 12].forEach((k, i) => tie(k, (a >> i) & 1))
    ;[6, 2, 15, 11].forEach((k, i) => tie(k, (bIn >> i) & 1))
    if (carryIn !== undefined) tie(7, carryIn)
    const s = run(c)
    return [4, 1, 13, 10, 9].reduce((total, k, i) => total + (s.levelOf(p(k, 2)) as number) * 2 ** i, 0)
  }
  it('adds two 4-bit numbers and a carry', () => {
    expect(sum(7, 9, 1)).toBe(17)
    expect(sum(15, 15, 0)).toBe(30)
  })
  it('adds one extra when the carry-in is left floating, because it reads HIGH', () => {
    expect(sum(3, 4)).toBe(8)
  })
})
