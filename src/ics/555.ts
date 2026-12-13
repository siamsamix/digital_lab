// 555 timer, astable wiring only: R1 from 5 V to pin 7, R2 from pin 7 to pins 2 and 6, C from pins 2 and 6 to ground.
import type { TimerDef } from './types'

export const chip555: TimerDef = {
  id: '555', name: 'Timer (astable)', pins: 8, vcc: 8, gnd: 1,
  labels: ['GND', 'TRIG', 'OUT', 'RESET', 'CTRL', 'THR', 'DIS', 'VCC'],
  inputs: [2, 4, 5, 6],
  outputs: [3],
  analyze(ctx) {
    const [n2, n6, n7] = [ctx.net(2), ctx.net(6), ctx.net(7)]
    const between = (r: { a: string; b: string }, x: string, ok: (n: string) => boolean) =>
      (r.a === x && ok(r.b)) || (r.b === x && ok(r.a))
    if (ctx.supply(ctx.net(4)) !== 1) return { problem: 'Connect pin 4 (RESET) to 5 V.' }
    if (n2 !== n6) return { problem: 'Join pin 2 (TRIG) to pin 6 (THR).' }
    if (n7 === n2) return { problem: 'Pin 7 (DIS) must not be joined directly to pins 2 and 6: put R2 between them.' }
    const r1 = ctx.resistors.filter(r => between(r, n7, n => ctx.supply(n) === 1))
    const r2 = ctx.resistors.filter(r => between(r, n7, n => n === n2))
    const c = ctx.capacitors.filter(k => between(k, n2, n => ctx.supply(n) === 0))
    if (r1.length !== 1) return { problem: 'Connect exactly one resistor (R1) from 5 V to pin 7 (DIS).' }
    if (r2.length !== 1) return { problem: 'Connect exactly one resistor (R2) from pin 7 (DIS) to pins 2 and 6.' }
    if (c.length !== 1) return { problem: 'Connect exactly one capacitor from pins 2 and 6 to ground.' }
    const [R1, R2, C] = [r1[0].ohms, r2[0].ohms, c[0].farads]
    if (!(R1 > 0 && R2 > 0 && C > 0)) return { problem: 'The resistors and the capacitor need values above zero.' }
    // Output high for 0.693 (R1 + R2) C, low for 0.693 R2 C: a frequency of about 1.44 / ((R1 + 2 R2) C).
    return { output: 3, high: Math.LN2 * (R1 + R2) * C, low: Math.LN2 * R2 * C }
  },
}
