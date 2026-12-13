// 74112: dual J-K flip-flop with active-low preset and clear. The clock edge that counts is the falling one.
import { lastLevel } from './helpers'
import type { ChipDef, Level, Levels } from './types'

const FFS = [
  { clk: 1, k: 2, j: 3, pre: 4, clr: 15, q: 5, qn: 6 },
  { clk: 13, k: 12, j: 11, pre: 10, clr: 14, q: 9, qn: 7 },
]

export const chip74112: ChipDef = {
  id: '74112', name: 'Dual J-K flip-flop, falling edge', pins: 16, vcc: 16, gnd: 8,
  labels: ['1CLK', '1K', '1J', '1/PRE', '1Q', '1/Q', '2/Q', 'GND', '2Q', '2/PRE', '2J', '2K', '2CLK', '2/CLR', '1/CLR', 'VCC'],
  inputs: FFS.flatMap(f => [f.j, f.k, f.clk, f.pre, f.clr]),
  outputs: FFS.flatMap(f => [f.q, f.qn]),
  gates: FFS.map(f => ({ in: [f.j, f.k, f.clk, f.pre, f.clr], out: [f.q, f.qn] })),
  evaluate(inp, mem) {
    const out: Levels = {}
    FFS.forEach((f, n) => {
      const falling = lastLevel(mem, `clk${n}`, inp[f.clk]) === 1 && inp[f.clk] === 0
      let q = (mem[`q${n}`] ?? 0) as Level
      if (!inp[f.pre]) q = 1 // preset; with clear also low, both outputs go high
      else if (!inp[f.clr]) q = 0
      else if (falling) q = inp[f.j] && inp[f.k] ? (q ? 0 : 1) : inp[f.j] ? 1 : inp[f.k] ? 0 : q
      mem[`q${n}`] = q
      out[f.q] = q
      out[f.qn] = !inp[f.pre] && !inp[f.clr] ? 1 : q ? 0 : 1
    })
    return out
  },
}
