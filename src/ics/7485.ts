// 7485: 4-bit magnitude comparator with cascade inputs.
import type { ChipDef, Level } from './types'

const A = [10, 12, 13, 15] // A0 to A3
const B = [9, 11, 14, 1] // B0 to B3

export const chip7485: ChipDef = {
  id: '7485', name: '4-bit comparator', pins: 16, vcc: 16, gnd: 8,
  labels: ['B3', 'A<Bin', 'A=Bin', 'A>Bin', 'A>B', 'A=B', 'A<B', 'GND', 'B0', 'A0', 'B1', 'A1', 'A2', 'B2', 'A3', 'VCC'],
  inputs: [...A, ...B, 2, 3, 4],
  outputs: [5, 6, 7],
  evaluate: inp => {
    const num = (pins: number[]) => pins.reduce((n, p, i) => n + inp[p] * 2 ** i, 0)
    const a = num(A)
    const b = num(B)
    const [ltIn, eqIn, gtIn] = [inp[2], inp[3], inp[4]]
    let gt: Level
    let lt: Level
    let eq: Level = 0
    if (a !== b) { gt = a > b ? 1 : 0; lt = a < b ? 1 : 0 }
    else if (eqIn) { gt = 0; lt = 0; eq = 1 }
    else { gt = ltIn ? 0 : 1; lt = gtIn ? 0 : 1 } // the cascade rows of the datasheet table, including L L L giving H H
    return { 5: gt, 6: eq, 7: lt }
  },
}
