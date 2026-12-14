import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Part } from '../core/circuit'
import { dipPins } from '../core/parts'
import { CHIPS } from '../ics/registry'
import { Editor } from './Editor'
import type { Tool } from './store'

const next = { ohms: 220, farads: 10e-6, ledColor: '#ff4d4d', chip: CHIPS[0].id }
const none = () => {}
const draw = (part: Part | undefined, tool: Tool = 'wire') =>
  renderToString(<Editor part={part} tool={tool} next={next} set={{ ohms: none, farads: none, ledColor: none, chip: none }} />)

describe('the value bar', () => {
  it('keeps its place, with a hint, when there is nothing to set, so picking a part never moves the board', () => {
    for (const html of [draw(undefined), draw(undefined, 'switch')]) { // a switch has no value to set
      expect(html).toContain('class="editor"')
      expect(html).toContain('Click a part to change its value')
    }
    expect(draw({ id: 'p1', kind: 'resistor', pins: ['b1:5a', 'b1:9a'], ohms: 220 })).toContain('class="editor sel"')
  })

  it('shows the value of the selected part, not the default for the next one', () => {
    const html = draw({ id: 'p1', kind: 'resistor', pins: ['b1:5a', 'b1:9a'], ohms: 4700 })
    expect(html).toContain('Selected resistor')
    expect(html).toContain('4.7 kΩ')
    expect(html).not.toContain('value="220 Ω"')
  })

  it('sets the value of the next part while a part tool is armed', () => {
    const html = draw(undefined, 'capacitor')
    expect(html).toContain('Next capacitor')
    expect(html).toContain('10 µF')
  })

  it('offers an LED its colours', () => {
    const html = draw({ id: 'p2', kind: 'led', pins: ['b1:5a', 'b1:9a'], color: '#38d66b' })
    expect(html).toContain('Selected led')
    expect(html).toContain('Green LED')
  })

  it('offers a selected chip only chips of the same size, because it has to fit the same holes', () => {
    const small = CHIPS.find(c => c.pins === 14)!
    const big = CHIPS.find(c => c.pins === 16)!
    const html = draw({ id: 'p3', kind: 'ic', pins: dipPins('b1:10c', 14)!, chip: small.id })
    expect(html).toContain(`value="${small.id}"`)
    expect(html).not.toContain(`value="${big.id}"`)
  })

  it('says how to use a selected part that has no value', () => {
    expect(draw({ id: 'p4', kind: 'switch', pins: ['b1:5a', 'b1:9a'] })).toContain('flip it')
  })
})
