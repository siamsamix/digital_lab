import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { allHoles } from '../core/breadboard'
import type { Part } from '../core/circuit'
import { Labels } from './Parts'

const pos = new Map(allHoles(['b1']).map(h => [h.id, h]))
const resistor = (id: string, a: string, b: string, ohms: number): Part => ({ id, kind: 'resistor', pins: [a, b], ohms })
const draw = (parts: Part[]) => renderToString(<svg><Labels parts={parts} pos={pos} /></svg>)
const numbers = (html: string, attr: string) => [...html.matchAll(new RegExp(` ${attr}="(-?[\\d.]+)"`, 'g'))].map(m => Number(m[1]))

describe('value labels', () => {
  it('write the value of resistors and capacitors', () => {
    const cap: Part = { id: 'p2', kind: 'capacitor', pins: ['b1:20a', 'b1:24a'], farads: 100e-9 }
    const html = draw([resistor('p1', 'b1:5a', 'b1:9a', 1000), cap])
    expect(html).toContain('1 kΩ')
    expect(html).toContain('100 nF')
  })

  it('leave out parts that have no value', () => {
    const led: Part = { id: 'p3', kind: 'led', pins: ['b1:5a', 'b1:9a'], color: '#ff4d4d' }
    expect(draw([led])).not.toContain('<text')
  })

  it('move apart when two would cover each other', () => {
    const [y1, y2] = numbers(draw([resistor('p1', 'b1:5a', 'b1:9a', 220), resistor('p2', 'b1:6a', 'b1:10a', 4700)]), 'y')
    expect(Math.abs(y1 - y2)).toBeGreaterThanOrEqual(12)
  })

  it('stand beside a part that stands upright', () => {
    const html = draw([resistor('p1', 'b1:5a', 'b1:5e', 330)])
    expect(numbers(html, 'x')[0]).toBe(6 * 14 + 13) // the part is in column 5, so x = 84, and the label starts 13 to the right
    expect(html).toContain('text-anchor:start')
  })
})
