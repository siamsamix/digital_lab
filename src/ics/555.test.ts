import { describe, expect, it } from 'vitest'
import { chip555 as chip } from './555'
import type { TimerContext, TimerSetup } from './types'

// A well-wired astable: R1 is 5 V to pin 7, R2 is pin 7 to pins 2 and 6, C is pins 2 and 6 to ground.
const nets: Record<number, string> = { 1: 'gnd', 2: 'timing', 3: 'out', 4: 'vcc', 5: 'ctrl', 6: 'timing', 7: 'dis', 8: 'vcc' }
type Change = { nets?: Record<number, string>; resistors?: TimerContext['resistors']; capacitors?: TimerContext['capacitors'] }
function ctx(change: Change = {}): TimerContext {
  const n = { ...nets, ...change.nets }
  return {
    net: k => n[k],
    supply: x => (x === 'vcc' ? 1 : x === 'gnd' ? 0 : undefined),
    resistors: change.resistors ?? [{ a: 'vcc', b: 'dis', ohms: 1000 }, { a: 'dis', b: 'timing', ohms: 10000 }],
    capacitors: change.capacitors ?? [{ a: 'timing', b: 'gnd', farads: 10e-6 }],
  }
}
const problem = (s: TimerSetup) => ('problem' in s ? s.problem : '')
const R1 = { a: 'vcc', b: 'dis', ohms: 1000 }
const R2 = { a: 'dis', b: 'timing', ohms: 10000 }

describe('555 timer', () => {
  it('has the datasheet pinout', () => {
    expect(chip.labels.join(' ')).toBe('GND TRIG OUT RESET CTRL THR DIS VCC')
    expect([chip.pins, chip.vcc, chip.gnd]).toEqual([8, 8, 1])
  })

  it('runs at about 1.44 / ((R1 + 2 R2) C), high for (R1 + R2) / (R1 + 2 R2) of the time', () => {
    const s = chip.analyze(ctx())
    if ('problem' in s) throw new Error(s.problem)
    expect(s.output).toBe(3)
    expect(1 / (s.high + s.low)).toBeCloseTo(1.44 / (21000 * 10e-6), 1)
    expect(s.high / (s.high + s.low)).toBeCloseTo(11 / 21, 3)
  })

  it('does not mind which way round the resistors and capacitor are wired', () => {
    const flipped = ctx({ resistors: [{ a: 'dis', b: 'vcc', ohms: 1000 }, { a: 'timing', b: 'dis', ohms: 10000 }], capacitors: [{ a: 'gnd', b: 'timing', farads: 10e-6 }] })
    expect(problem(chip.analyze(flipped))).toBe('')
  })

  const cases: [string, Change, RegExp][] = [
    ['pin 4 is not at 5 V', { nets: { 4: 'other' } }, /pin 4/],
    ['pins 2 and 6 are not joined', { nets: { 6: 'elsewhere' } }, /Join pin 2/],
    ['pin 7 is wired straight to pins 2 and 6', { nets: { 7: 'timing' } }, /directly/],
    ['R1 is missing', { resistors: [R2] }, /R1/],
    ['there are two resistors from 5 V to pin 7', { resistors: [R1, { ...R1, ohms: 2000 }, R2] }, /R1/],
    ['R2 is missing', { resistors: [R1] }, /R2/],
    ['the capacitor is missing', { capacitors: [] }, /capacitor/],
    ['the capacitor goes to 5 V instead of ground', { capacitors: [{ a: 'timing', b: 'vcc', farads: 10e-6 }] }, /capacitor/],
    ['a value is zero', { capacitors: [{ a: 'timing', b: 'gnd', farads: 0 }] }, /above zero/],
  ]
  it.each(cases)('says what is wrong when %s', (_why, change, message) => {
    expect(problem(chip.analyze(ctx(change)))).toMatch(message)
  })
})
