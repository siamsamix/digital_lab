import { describe, expect, it } from 'vitest'
import { chip74112 as chip } from './74112'
import { expectLabels, lv } from './testing'

// Flip-flop 1: CLK 1, K 2, J 3, PRE 4, CLR 15, Q 5, Q-bar 6. Flip-flop 2: CLK 13, K 12, J 11, PRE 10, CLR 14, Q 9, Q-bar 7.
const ff1 = { clk: 1, k: 2, j: 3, pre: 4, clr: 15, q: 5, qn: 6 }
const ff2 = { clk: 13, k: 12, j: 11, pre: 10, clr: 14, q: 9, qn: 7 }
type Pin = 'clk' | 'j' | 'k' | 'pre' | 'clr'

/** One flip-flop with memory. Call it with the pins you want to change; it returns [Q, Q-bar]. */
function bench(f: typeof ff1) {
  const mem = {}
  const now: Record<number, number> = { 1: 1, 13: 1, 4: 1, 10: 1, 15: 1, 14: 1, 2: 0, 3: 0, 12: 0, 11: 0 }
  const step = (set: Partial<Record<Pin, number>>) => {
    for (const [pin, v] of Object.entries(set)) now[f[pin as Pin]] = v
    const out = chip.evaluate(lv(now), mem)
    return [out[f.q], out[f.qn]]
  }
  /** One clock pulse: the clock goes high, then falls. The fall is the edge that counts. */
  const pulse = (j: number, k: number) => { step({ j, k, clk: 1 }); return step({ clk: 0 }) }
  return { step, pulse }
}

describe('74112 dual J-K flip-flop', () => {
  it('has the datasheet pinout', () => {
    expectLabels(chip, '1CLK 1K 1J 1/PRE 1Q 1/Q 2/Q GND 2Q 2/PRE 2J 2K 2CLK 2/CLR 1/CLR VCC')
  })

  for (const [name, f] of [['flip-flop 1', ff1], ['flip-flop 2', ff2]] as const)
    describe(name, () => {
      it('follows the J-K function table on the falling edge', () => {
        const { step, pulse } = bench(f)
        step({ pre: 0 }); step({ pre: 1 }) // start with Q = 1
        expect(pulse(0, 0)).toEqual([1, 0]) // hold
        expect(pulse(0, 1)).toEqual([0, 1]) // reset
        expect(pulse(1, 0)).toEqual([1, 0]) // set
        expect(pulse(1, 1)).toEqual([0, 1]) // toggle
        expect(pulse(1, 1)).toEqual([1, 0]) // toggle
      })

      it('changes on the falling edge and not on the rising edge', () => {
        const { step } = bench(f)
        step({ clr: 0 }); step({ clr: 1, j: 1, k: 0 }) // Q = 0, then J = 1 and K = 0
        expect(step({ clk: 0 })).toEqual([1, 0]) // the fall sets Q
        step({ j: 0, k: 1 })
        expect(step({ clk: 1 })).toEqual([1, 0]) // the rise does nothing
        expect(step({ clk: 0 })).toEqual([0, 1]) // the next fall resets Q
      })

      it('presets and clears without a clock, and both low gives Q = Q-bar = 1', () => {
        const { step } = bench(f)
        expect(step({ pre: 0 })).toEqual([1, 0])
        expect(step({ pre: 1, clr: 0 })).toEqual([0, 1])
        expect(step({ pre: 0 })).toEqual([1, 1])
      })
    })
})
