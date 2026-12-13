import type { ChipDef, Level, Levels, Mem } from './types'

export const NAND = (a: Level, b: Level): Level => (a && b ? 0 : 1)
export const NOR = (a: Level, b: Level): Level => (a || b ? 0 : 1)
export const AND = (a: Level, b: Level): Level => (a && b ? 1 : 0)
export const OR = (a: Level, b: Level): Level => (a || b ? 1 : 0)
export const XOR = (a: Level, b: Level): Level => (a !== b ? 1 : 0)
export const NOT = (a: Level): Level => (a ? 0 : 1)

// The pinout shared by the 7400, 7408, 7432 and 7486.
export const GATE_LABELS_A = ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC']
export const GATES_A = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]] // each gate: [input pins..., output pin]

/** A 14-pin package of independent gates. Pin 7 is ground and pin 14 is 5 V. */
export function gateChip(id: string, name: string, labels: string[], gates: number[][], fn: (...i: Level[]) => Level): ChipDef {
  const blocks = gates.map(g => ({ in: g.slice(0, -1), out: g.slice(-1) }))
  return {
    id, name, labels, pins: 14, vcc: 14, gnd: 7,
    inputs: blocks.flatMap(b => b.in),
    outputs: blocks.flatMap(b => b.out),
    gates: blocks,
    evaluate: inp => Object.fromEntries(blocks.map(b => [b.out[0], fn(...b.in.map(p => inp[p]))])) as Levels,
  }
}

/** Remembers the level seen under `key` and returns the level remembered before (undefined the first time). Used to spot clock edges. */
export function lastLevel(mem: Mem, key: string, now: Level): Level | undefined {
  const was = mem.powerUp ? undefined : (mem[key] as Level | undefined) // edges seen while a chip powers up do not count
  mem[key] = now
  return was
}
