import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { allHoles } from '../core/breadboard'
import type { Part } from '../core/circuit'
import { dipPins } from '../core/parts'
import { serialize } from '../core/save'
import App from './App'
import { Labels, PartView } from './Parts'
import { CHIPS } from '../ics/registry'
import { LED_COLORS, WIRE_COLORS, useApp } from './store'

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
      <svg>
        <PartView part={cap} pos={pos} sim={s().sim} active={false} selected={false} slot={0} onToggle={() => {}} onPress={() => {}} />
        <Labels parts={[cap]} pos={pos} />
      </svg>,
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

describe('changing a part after it is placed', () => {
  const placed = (kind: string) => s().history.present.parts.filter(p => p.kind === kind).at(-1)!
  const now = (id: string) => s().history.present.parts.find(p => p.id === id)!

  it('changes the value of the selected resistor, capacitor and LED, and undo puts them back', () => {
    s().setTool('resistor'); click('b1:58a', 'b1:60a')
    const r = placed('resistor').id
    const was = now(r).ohms
    s().select(r); s().setOhms(4700)
    expect(now(r).ohms).toBe(4700)
    s().undo()
    expect(now(r).ohms).toBe(was)

    s().setTool('capacitor'); click('b1:58b', 'b1:60b')
    const c = placed('capacitor').id
    s().select(c); s().setFarads(1e-6)
    expect(now(c).farads).toBe(1e-6)

    s().setTool('led'); click('b1:58d', 'b1:60d')
    const l = placed('led').id
    s().select(l); s().setLedColor('#38d66b')
    expect(now(l).color).toBe('#38d66b')
  })

  it('swaps the chip of a selected chip for another that fits, and refuses one that does not', () => {
    const fits = CHIPS.filter(c => c.pins === 14)
    s().setChip(fits[0].id); s().setTool('ic'); click('b1:50c')
    const id = placed('ic').id
    s().select(id)
    s().setChip(fits[1].id)
    expect(now(id).chip).toBe(fits[1].id)
    const before = s().chip
    s().setChip(CHIPS.find(c => c.pins === 16)!.id) // a 16-pin chip does not fit 14 holes
    expect(now(id).chip).toBe(fits[1].id)
    expect(s().chip).toBe(before)
  })

  it('keeps the zoom between 40% and 400%', () => {
    s().setZoom(100)
    expect(s().zoom).toBe(4)
    s().setZoom(0.01)
    expect(s().zoom).toBe(0.4)
    s().setZoom(1)
  })
})

describe('resetting everything', () => {
  it('starts from scratch: no circuit, no undo history, every setting back to its default', () => {
    s().setOhms(4700); s().setFarads(1e-6); s().setLedColor('#38d66b'); s().setColor('#2e9e5b')
    s().setZoom(2); s().setTool('led'); s().togglePause()
    expect(s().history.present.parts.length).toBeGreaterThan(0)
    s().resetAll()
    const c = s().history.present
    expect([c.boards, c.wires.length, c.parts.length]).toEqual([['b1'], 0, 0])
    expect(s().history.past).toHaveLength(0)
    s().undo() // nothing to go back to
    expect(s().history.present.parts).toHaveLength(0)
    expect(s()).toMatchObject({ inputs: {}, tool: 'wire', ohms: 220, farads: 10e-6, zoom: 1, running: true, selected: null, draft: null, drag: null, time: 0 })
    expect(s().ledColor).toBe(LED_COLORS[0].hex)
    expect(s().color).toBe(WIRE_COLORS[0].hex)
    expect(s().sim.leds).toEqual({})
    expect(s().sim.ics).toEqual({})
    expect(s().sim.errors).toEqual([])
  })
})
