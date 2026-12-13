import { expect } from 'vitest'
import type { ChipDef, Level, Levels } from './types'

export const lv = (o: Record<number, number>) => o as Levels
/** Levels for `pins` (the first pin is bit 0) that spell out `value` in binary. */
export const bits = (pins: number[], value: number): Levels =>
  lv(Object.fromEntries(pins.map((p, i) => [p, (value >> i) & 1])))

/** Pin names in pin order, typed in from the datasheet. VCC is the last pin and GND is half way round. */
export function expectLabels(chip: ChipDef, labels: string) {
  expect(chip.labels.join(' ')).toBe(labels)
  expect([chip.vcc, chip.gnd]).toEqual([chip.pins, chip.pins / 2])
}

/** Pin names, and each gate as [input pins..., output pin], typed in from the datasheet. */
export function expectDatasheet(chip: ChipDef, labels: string, gates: number[][]) {
  expectLabels(chip, labels)
  expect(chip.gates!.map(g => [...g.in, ...g.out])).toEqual(gates)
}

/** A truth table applied to every gate. Each row is [inputs..., output]. */
export function expectTruthTable(chip: ChipDef, rows: number[][]) {
  for (const g of chip.gates!)
    for (const row of rows) {
      const inp = Object.fromEntries(chip.inputs.map(p => [p, 0])) as Levels
      g.in.forEach((pin, i) => { inp[pin] = row[i] as Level })
      expect(chip.evaluate(inp, {})[g.out[0]], `${chip.id}, output pin ${g.out[0]}, inputs ${row.slice(0, -1)}`).toBe(row[row.length - 1])
    }
}
