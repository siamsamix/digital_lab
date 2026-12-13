import { describe, expect, it } from 'vitest'
import { chip7485 as chip } from './7485'
import { bits, expectLabels, lv } from './testing'

const A = [10, 12, 13, 15] // A0 to A3
const B = [9, 11, 14, 1] // B0 to B3
const compare = (a: number, b: number, gtIn: number, ltIn: number, eqIn: number) => {
  const out = chip.evaluate(lv({ ...bits(A, a), ...bits(B, b), 4: gtIn, 2: ltIn, 3: eqIn }), {})
  return [out[5], out[7], out[6]] // A>B, A<B, A=B
}

describe('7485 4-bit comparator', () => {
  it('has the datasheet pinout', () => {
    expect(chip.pins).toBe(16)
    expectLabels(chip, 'B3 A<Bin A=Bin A>Bin A>B A=B A<B GND B0 A0 B1 A1 A2 B2 A3 VCC')
  })

  it('compares A and B whatever the cascade inputs say', () => {
    for (let a = 0; a < 16; a++)
      for (let b = 0; b < 16; b++)
        if (a !== b)
          for (let cascade = 0; cascade < 8; cascade++)
            expect(compare(a, b, cascade & 1, (cascade >> 1) & 1, cascade >> 2), `${a} vs ${b}`).toEqual(a > b ? [1, 0, 0] : [0, 1, 0])
  })

  it('follows the cascade inputs when A equals B (datasheet function table)', () => {
    // [A>B in, A<B in, A=B in, A>B, A<B, A=B]
    const rows = [[1, 0, 0, 1, 0, 0], [0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 0, 1], [1, 1, 1, 0, 0, 1], [1, 1, 0, 0, 0, 0], [0, 0, 0, 1, 1, 0]]
    for (const [gtIn, ltIn, eqIn, gt, lt, eq] of rows)
      expect(compare(9, 9, gtIn, ltIn, eqIn), `cascade ${gtIn}${ltIn}${eqIn}`).toEqual([gt, lt, eq])
  })
})
