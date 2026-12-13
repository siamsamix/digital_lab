// The 555 on the breadboard: its output follows simulated time, and other chips see its edges.
import { describe, expect, it } from 'vitest'
import { railId, terminalId } from '../core/breadboard'
import { addPart, addWire, emptyCircuit, type Circuit } from '../core/circuit'
import { dipPins } from '../core/parts'
import { simulate, type Sim } from '../core/simulate'
import { getChip } from './registry'

const t = (col: number, row: string) => terminalId('b1', col, row)
const R = (rail: number, i: number) => railId('b1', rail, i) // rail 0 carries 5 V, rail 1 carries ground
const w = (c: Circuit, a: string, b: string) => addWire(c, a, b, [], '#000000')
const run = (c: Circuit, prev?: Sim, time = 0) => simulate(c, {}, getChip, prev, time)
// A free hole in the strip of pin k of a chip with n pins whose pin 1 is in column c0. i picks a different spare hole.
const pinAt = (c0: number, n: number, k: number, i = 0) => (k <= n / 2 ? t(c0 - 1 + k, 'ghi'[i]) : t(c0 + n - k, 'dcb'[i]))

interface Wiring { reset?: boolean; join?: boolean; cap?: boolean; power?: boolean }
/** An astable 555 in columns 10 to 13 with R1 = 1 k, R2 = 10 k and C = 10 uF. */
function astable({ reset = true, join = true, cap = true, power = true }: Wiring = {}) {
  const p = (k: number, i = 0) => pinAt(10, 8, k, i)
  let c = addPart(emptyCircuit(), 'supply', [R(0, 0), R(1, 0)])
  c = addPart(c, 'ic', dipPins(t(10, 'a'), 8)!, { chip: '555' })
  const id = c.parts[c.parts.length - 1].id
  if (power) { c = w(c, p(8), R(0, 1)); c = w(c, p(1), R(1, 1)) }
  if (reset) c = w(c, p(4, 1), R(0, 2))
  if (join) c = w(c, p(2, 1), p(6, 1))
  c = addPart(c, 'resistor', [R(0, 3), p(7)], { ohms: 1000 }) // R1
  c = addPart(c, 'resistor', [p(7, 1), p(6, 2)], { ohms: 10000 }) // R2
  if (cap) c = addPart(c, 'capacitor', [p(2, 2), R(1, 3)], { farads: 10e-6 })
  return { c, p, id }
}

describe('555 astable on the breadboard', () => {
  it('runs at about 1.44 / ((R1 + 2 R2) C), and its output follows time', () => {
    const { c, p, id } = astable()
    const s0 = run(c)
    const timer = s0.timers[id]
    expect(1 / (timer.high + timer.low)).toBeCloseTo(1.44 / (21000 * 10e-6), 1)
    const out = (time: number) => run(c, s0, time).levelOf(p(3, 2))
    expect([0, 0.05, 0.09, 0.16, 0.23].map(out)).toEqual([1, 1, 0, 1, 0]) // high 76 ms, low 69 ms
  })

  it('lights an LED in step with the output', () => {
    const { c: c0, p } = astable()
    let c = addPart(c0, 'resistor', [p(3, 1), t(30, 'a')], { ohms: 330 })
    c = addPart(c, 'led', [t(30, 'b'), R(1, 4)])
    const led = c.parts[c.parts.length - 1].id
    const s0 = run(c)
    expect(s0.leds[led].on).toBe(true)
    expect(run(c, s0, 0.09).leds[led].on).toBe(false)
  })

  it('clocks a flip-flop, with no false edge when everything powers up', () => {
    const { c: c0, p } = astable()
    const q = (k: number, i = 0) => pinAt(20, 16, k, i)
    let c = addPart(c0, 'ic', dipPins(t(20, 'a'), 16)!, { chip: '74112' })
    c = w(c, q(16), R(0, 4))
    c = w(c, q(8), R(1, 4))
    for (const k of [2, 3, 4, 15]) c = w(c, q(k, 1), R(0, 5)) // K, J, PRE and CLR high: it toggles
    c = w(c, p(3, 1), q(1, 1)) // the 555 output is the clock of flip-flop 1
    let s = run(c)
    expect(s.levelOf(q(5, 2))).toBe(0) // the clock starts high: no edge yet
    s = run(c, s, 0.09) // the clock falls: Q toggles
    expect(s.levelOf(q(5, 2))).toBe(1)
    s = run(c, s, 0.16) // the clock rises: nothing
    expect(s.levelOf(q(5, 2))).toBe(1)
    s = run(c, s, 0.23) // the clock falls again
    expect(s.levelOf(q(5, 2))).toBe(0)
  })

  const wrong: [string, Wiring, RegExp][] = [
    ['pin 4 is not wired to 5 V', { reset: false }, /pin 4/],
    ['pins 2 and 6 are not joined', { join: false }, /Join pin 2/],
    ['there is no capacitor', { cap: false }, /capacitor/],
  ]
  it.each(wrong)('shows a clear message when %s', (_why, wiring, message) => {
    const { c, id } = astable(wiring)
    const s = run(c)
    expect(s.ics[id].problem).toMatch(message)
    expect(s.errors.map(e => e.message).join()).toMatch(message)
    expect(s.timers[id]).toBeUndefined()
  })

  it('does nothing and is marked when it has no power', () => {
    const { c, id } = astable({ power: false })
    const s = run(c)
    expect(s.ics[id].powered).toBe(false)
    expect(s.timers[id]).toBeUndefined()
  })
})
