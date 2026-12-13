// 74283: 4-bit binary full adder with fast carry. Sum = A + B + C0.
import type { ChipDef, Level, Levels } from './types'

const A = [5, 3, 14, 12] // A1 to A4
const B = [6, 2, 15, 11] // B1 to B4
const SUM = [4, 1, 13, 10] // S1 to S4

export const chip74283: ChipDef = {
  id: '74283', name: '4-bit adder', pins: 16, vcc: 16, gnd: 8,
  labels: ['S2', 'B2', 'A2', 'S1', 'A1', 'B1', 'C0', 'GND', 'C4', 'S4', 'B4', 'A4', 'S3', 'A3', 'B3', 'VCC'],
  inputs: [...A, ...B, 7],
  outputs: [...SUM, 9],
  evaluate: inp => {
    const num = (pins: number[]) => pins.reduce((n, p, i) => n + inp[p] * 2 ** i, 0)
    const total = num(A) + num(B) + inp[7]
    const out: Levels = { 9: ((total >> 4) & 1) as Level }
    SUM.forEach((p, i) => { out[p] = ((total >> i) & 1) as Level })
    return out
  },
}
