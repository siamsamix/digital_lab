import { describe, expect, it } from 'vitest'
import { chip74283 as chip } from './74283'
import { bits, expectLabels, lv } from './testing'

describe('74283 4-bit adder', () => {
  it('has the datasheet pinout', () => {
    expect(chip.pins).toBe(16)
    expectLabels(chip, 'S2 B2 A2 S1 A1 B1 C0 GND C4 S4 B4 A4 S3 A3 B3 VCC')
  })

  it('adds A + B + C0 for every input combination', () => {
    for (let n = 0; n < 512; n++) {
      const [a, b, cin] = [n & 15, (n >> 4) & 15, n >> 8]
      const out = chip.evaluate(lv({ ...bits([5, 3, 14, 12], a), ...bits([6, 2, 15, 11], b), 7: cin }), {})
      const got = [4, 1, 13, 10, 9].reduce((s, p, i) => s + out[p] * 2 ** i, 0) // S1 to S4, then C4
      expect(got, `${a} + ${b} + ${cin}`).toBe(a + b + cin)
    }
  })
})
