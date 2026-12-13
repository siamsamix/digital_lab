import { describe, expect, it } from 'vitest'
import { chip7474 as chip } from './7474'
import { expectLabels, lv } from './testing'

// Flip-flop 1: CLR 1, D 2, CLK 3, PRE 4, Q 5, Q-bar 6. Flip-flop 2: CLR 13, D 12, CLK 11, PRE 10, Q 9, Q-bar 8.
const ff1 = { clr: 1, d: 2, clk: 3, pre: 4, q: 5, qn: 6 }
const ff2 = { clr: 13, d: 12, clk: 11, pre: 10, q: 9, qn: 8 }

/** One flip-flop with memory. Call it with the pins you want to change; it returns [Q, Q-bar]. */
function bench(f: typeof ff1) {
  const mem = {}
  const now: Record<number, number> = { 1: 1, 4: 1, 13: 1, 10: 1, 2: 0, 3: 0, 12: 0, 11: 0 }
  return (set: Partial<Record<'clr' | 'd' | 'clk' | 'pre', number>>) => {
    for (const [pin, v] of Object.entries(set)) now[f[pin as 'clr' | 'd' | 'clk' | 'pre']] = v
    const out = chip.evaluate(lv(now), mem)
    return [out[f.q], out[f.qn]]
  }
}

describe('7474 dual D flip-flop', () => {
  it('has the datasheet pinout', () => {
    expectLabels(chip, '1/CLR 1D 1CLK 1/PRE 1Q 1/Q GND 2/Q 2Q 2/PRE 2CLK 2D 2/CLR VCC')
  })

  for (const [name, f] of [['flip-flop 1', ff1], ['flip-flop 2', ff2]] as const)
    describe(name, () => {
      it('takes D only on the rising edge of the clock', () => {
        const step = bench(f)
        expect(step({ d: 1 })).toEqual([0, 1]) // D alone does nothing
        expect(step({ clk: 1 })).toEqual([1, 0]) // rising edge loads 1
        expect(step({ d: 0 })).toEqual([1, 0]) // D changes while the clock is high: no effect
        expect(step({ clk: 0 })).toEqual([1, 0]) // falling edge: no effect
        expect(step({ clk: 1 })).toEqual([0, 1]) // rising edge loads 0
      })

      it('presets and clears without a clock, and both low gives Q = Q-bar = 1', () => {
        const step = bench(f)
        expect(step({ pre: 0 })).toEqual([1, 0])
        expect(step({ pre: 1, clr: 0 })).toEqual([0, 1])
        expect(step({ pre: 0 })).toEqual([1, 1])
      })
    })
})
