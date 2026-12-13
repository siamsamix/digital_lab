// 7474: dual D flip-flop with preset and clear. The clock edge that counts is the rising one.
import { lastLevel } from './helpers'
import type { ChipDef, Level, Levels } from './types'

const FFS = [
  { clr: 1, d: 2, clk: 3, pre: 4, q: 5, qn: 6 },
  { clr: 13, d: 12, clk: 11, pre: 10, q: 9, qn: 8 },
]

export const chip7474: ChipDef = {
  id: '7474', name: 'Dual D flip-flop, rising edge', pins: 14, vcc: 14, gnd: 7,
  labels: ['1/CLR', '1D', '1CLK', '1/PRE', '1Q', '1/Q', 'GND', '2/Q', '2Q', '2/PRE', '2CLK', '2D', '2/CLR', 'VCC'],
  inputs: FFS.flatMap(f => [f.d, f.clk, f.pre, f.clr]),
  outputs: FFS.flatMap(f => [f.q, f.qn]),
  gates: FFS.map(f => ({ in: [f.d, f.clk, f.pre, f.clr], out: [f.q, f.qn] })),
  evaluate(inp, mem) {
    const out: Levels = {}
    FFS.forEach((f, n) => {
      const rising = lastLevel(mem, `clk${n}`, inp[f.clk]) === 0 && inp[f.clk] === 1
      let q = (mem[`q${n}`] ?? 0) as Level
      if (!inp[f.pre]) q = 1 // preset; with clear also low, both outputs go high
      else if (!inp[f.clr]) q = 0
      else if (rising) q = inp[f.d]
      mem[`q${n}`] = q
      out[f.q] = q
      out[f.qn] = !inp[f.pre] && !inp[f.clr] ? 1 : q ? 0 : 1
    })
    return out
  },
}
