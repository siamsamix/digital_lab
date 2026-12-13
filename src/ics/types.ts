// What every chip provides. A chip is plain data plus one function, so adding a chip never touches core or ui.
export type Level = 0 | 1
export type Levels = Record<number, Level> // keyed by pin number, counting from 1
export type Mem = Record<string, unknown> // a chip's own memory (flip-flops, counters)

export interface ChipDef {
  id: string
  name: string
  pins: number
  vcc: number // pin number
  gnd: number // pin number
  inputs: number[]
  outputs: number[]
  /** Short pin names for display. Index 0 is pin 1. */
  labels: string[]
  /** Independent blocks, such as each gate. A floating input is only flagged when its block's output is used. */
  gates?: { in: number[]; out: number[] }[]
  /** Output levels for the given input levels. One call is one gate delay. `mem` persists between calls. */
  evaluate(inp: Levels, mem: Mem): Levels
}

/** What a timer chip can see of the circuit: the net of each of its pins (equal strings mean joined), the supplies, and the parts between nets. */
export interface TimerContext {
  net(pin: number): string
  supply(net: string): 0 | 1 | undefined // 1 on the 5 V net, 0 on the ground net
  resistors: { a: string; b: string; ohms: number }[]
  capacitors: { a: string; b: string; farads: number }[]
}
/** Either what is wrong with the wiring, or the output pin and how long it stays high and low (in seconds). */
export type TimerSetup = { problem: string } | { output: number; high: number; low: number }
/** A chip that runs by itself over time, like the 555. It reads its own wiring instead of evaluating logic levels. */
export interface TimerDef extends Omit<ChipDef, 'evaluate' | 'gates'> {
  analyze(ctx: TimerContext): TimerSetup
}
export type AnyChip = ChipDef | TimerDef
