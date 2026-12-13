import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { allHoles } from '../core/breadboard'
import type { Part } from '../core/circuit'
import { dipPins } from '../core/parts'
import { serialize } from '../core/save'
import App from './App'
import { PartView } from './Parts'
import { CHIPS } from '../ics/registry'
import { useApp } from './store'

const s = () => useApp.getState()
const click = (...holes: string[]) => holes.forEach(h => s().place(h))

describe('building a lit LED', () => {
  it('places parts, refuses used holes, lights the LED and draws every part', () => {
    s().setTool('supply'); click('b1:R0.0', 'b1:R1.0')
    s().setTool('resistor'); click('b1:R0.5', 'b1:1a')
    s().setTool('led'); click('b1:1b', 'b1:2a')
    s().setTool('button'); click('b1:10c')
    s().setTool('switch'); click('b1:20a', 'b1:25a')
    expect(s().history.present.parts).toHaveLength(5)

    s().setTool('resistor'); click('b1:1b') // already holds the LED
    expect(s().notice).not.toBe('')
    expect(s().history.present.parts).toHaveLength(5)

    s().setTool('wire'); s().startWire('b1:2b'); s().finishWire('b1:R1.5')
    const led = s().history.present.parts.find(p => p.kind === 'led')!
    expect(s().sim.leds[led.id].on).toBe(true)

    s().togglePause()
    s().undo() // removes the wire: the LED goes dark, but the paused simulation does not notice
    expect(s().sim.leds[led.id].on).toBe(true)
    s().togglePause()
    expect(s().sim.leds[led.id].on).toBe(false)

    const pos = new Map(allHoles(s().history.present.boards).map(h => [h.id, h]))
    const html = renderToString(
      <svg>
        {s().history.present.parts.map(p => (
          <PartView key={p.id} part={p} pos={pos} sim={s().sim} active selected={false} slot={0} onToggle={() => {}} onPress={() => {}} />
        ))}
      </svg>,
    )
    for (const cls of ['res', 'led-body', 'sw-body', 'btn-cap down', 'supply-body']) expect(html).toContain(cls)
    expect(renderToString(<App />)).toContain('Digital Lab Simulator')
  })
})

describe('placing a chip', () => {
  it('puts it across the gap, marks it unpowered and draws it', () => {
    s().setChip(CHIPS[0].id); s().setTool('ic'); click('b1:30c')
    const ic = s().history.present.parts.find(p => p.kind === 'ic')!
    expect(ic.pins).toHaveLength(CHIPS[0].pins)
    expect(ic.pins[0]).toBe('b1:30f')
    expect(s().sim.ics[ic.id].powered).toBe(false)
    const pos = new Map(allHoles(s().history.present.boards).map(h => [h.id, h]))
    const html = renderToString(
      <svg><PartView part={ic} pos={pos} sim={s().sim} active={false} selected={false} slot={0} onToggle={() => {}} onPress={() => {}} /></svg>,
    )
    expect(html).toContain('NO POWER')
  })
})

describe('placing a capacitor', () => {
  it('stores its value and draws it', () => {
    s().setFarads(100e-9); s().setTool('capacitor'); click('b1:40a', 'b1:44a')
    const cap = s().history.present.parts.find(p => p.kind === 'capacitor')!
    expect(cap.farads).toBe(100e-9)
    const pos = new Map(allHoles(s().history.present.boards).map(h => [h.id, h]))
    const html = renderToString(
      <svg><PartView part={cap} pos={pos} sim={s().sim} active={false} selected={false} slot={0} onToggle={() => {}} onPress={() => {}} /></svg>,
    )
    expect(html).toContain('100 nF')
  })
})

describe('moving a part', () => {
  it('places one part at a time, slides it, stretches a leg, and undoes both', () => {
    s().setTool('resistor'); click('b1:45a', 'b1:48a')
    expect(s().tool).toBe('wire') // back to selecting after one part
    const id = s().history.present.parts.find(p => p.kind === 'resistor' && p.pins[0] === 'b1:45a')!.id
    const pinsOf = () => s().history.present.parts.find(p => p.id === id)!.pins

    s().dragStart(id, null, { x: 100, y: 100 })
    s().dragMove({ x: 100 + 3 * 14, y: 100 + 14 }, null) // three columns right, one row down
    expect(s().dragEnd()).toBe(true)
    expect(pinsOf()).toEqual(['b1:48b', 'b1:51b'])

    s().dragStart(id, 1, { x: 0, y: 0 })
    s().dragMove({ x: 0, y: 0 }, 'b1:55b') // drag the second leg
    expect(s().dragEnd()).toBe(true)
    expect(pinsOf()).toEqual(['b1:48b', 'b1:55b'])

    s().dragStart(id, null, { x: 0, y: 0 })
    s().dragMove({ x: -2000, y: 0 }, null) // far off the board: it stays where it was
    expect(s().dragEnd()).toBe(false)

    s().undo(); s().undo()
    expect(pinsOf()).toEqual(['b1:45a', 'b1:48a'])
  })

  it('keeps the tool armed while Shift is held', () => {
    s().setTool('resistor'); s().place('b1:30j'); s().place('b1:33j', true)
    expect(s().tool).toBe('resistor')
    s().setTool('wire')
  })
})

describe('mistakes show on the parts', () => {
  it('draws a warning triangle on an LED with no resistor, and a ring on each floating input', () => {
    const pos = new Map(allHoles(['b1']).map(h => [h.id, h]))
    const led: Part = { id: 'p90', kind: 'led', pins: ['b1:60a', 'b1:61a'], color: '#ff4d4d' }
    const chip: Part = { id: 'p91', kind: 'ic', pins: dipPins('b1:20c', 14)!, chip: CHIPS[0].id }
    const sim = { ...s().sim, leds: { p90: { on: true, noResistor: true } }, ics: { p91: { powered: true, floating: [2, 5] } } }
    const html = renderToString(
      <svg>
        {[led, chip].map(p => (
          <PartView key={p.id} part={p} pos={pos} sim={sim} active={false} selected={false} slot={0} onToggle={() => {}} onPress={() => {}} />
        ))}
      </svg>,
    )
    expect(html).toContain('warn-mark')
    expect(html.match(/class="float"/g)).toHaveLength(2)
  })
})

describe('saving and loading', () => {
  it('starts over, undoes that, and loads a saved circuit back', () => {
    const before = s().history.present
    const text = serialize(before, s().inputs)
    s().newCircuit()
    expect(s().history.present.parts).toHaveLength(0)
    s().undo()
    expect(s().history.present).toBe(before)
    s().newCircuit()
    expect(s().loadText(text)).toBe('')
    expect(s().history.present.parts).toHaveLength(before.parts.length)
    expect(s().loadText('not a circuit')).not.toBe('')
    expect(s().history.present.parts).toHaveLength(before.parts.length) // a bad file changes nothing
  })
})
