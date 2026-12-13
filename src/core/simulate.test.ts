import { describe, expect, it } from 'vitest'
import { railId, terminalId } from './breadboard'
import { addPart, addWire, emptyCircuit, isConnected, type Circuit, type Inputs, type PartKind } from './circuit'
import { buttonPins } from './parts'
import { simulate } from './simulate'

const t = (col: number, row: string) => terminalId('b1', col, row)
const R = (rail: number, i: number) => railId('b1', rail, i) // rail 0 carries 5 V, rail 1 carries ground
const wire = (c: Circuit, a: string, b: string) => addWire(c, a, b, [], '#000000')
const part = (c: Circuit, kind: PartKind, ...pins: string[]) => addPart(c, kind, pins)
const lastId = (c: Circuit) => c.parts[c.parts.length - 1].id
const powered = () => part(emptyCircuit(), 'supply', R(0, 0), R(1, 0))
const led = (c: Circuit, inputs: Inputs = {}) => simulate(c, inputs).leds[c.parts.find(p => p.kind === 'led')!.id]

describe('LEDs', () => {
  it('light through a resistor, with no warning', () => {
    let c = powered()
    c = part(c, 'resistor', R(0, 5), t(1, 'a'))
    c = part(c, 'led', t(1, 'b'), t(2, 'a'))
    c = wire(c, t(2, 'b'), R(1, 3))
    expect(led(c)).toEqual({ on: true, noResistor: false })
  })

  it('light but warn when nothing limits the current', () => {
    let c = wire(powered(), R(0, 3), t(1, 'a'))
    c = part(c, 'led', t(1, 'b'), t(2, 'a'))
    c = wire(c, t(2, 'b'), R(1, 3))
    expect(led(c)).toEqual({ on: true, noResistor: true })
  })

  it('stay dark when connected the wrong way round', () => {
    let c = wire(powered(), R(0, 3), t(1, 'a'))
    c = part(c, 'led', t(2, 'a'), t(1, 'b'))
    c = wire(c, t(2, 'b'), R(1, 3))
    expect(led(c).on).toBe(false)
  })

  it('stay dark when only a pull-down reaches the anode', () => {
    let c = part(powered(), 'resistor', R(0, 5), R(1, 5)) // a resistor across the supply
    c = part(c, 'resistor', t(1, 'a'), R(1, 6)) // pull-down on the anode
    c = part(c, 'led', t(1, 'b'), t(2, 'a'))
    c = wire(c, t(2, 'b'), R(1, 3))
    expect(led(c).on).toBe(false)
  })

  it('stay dark without a supply', () => {
    let c = part(emptyCircuit(), 'resistor', R(0, 5), t(1, 'a'))
    c = part(c, 'led', t(1, 'b'), t(2, 'a'))
    c = wire(c, t(2, 'b'), R(1, 3))
    expect(led(c).on).toBe(false)
  })
})

// 5 V -> resistor -> LED -> (button or switch) -> ground
function withGate(kind: 'button' | 'switch') {
  let c = wire(powered(), R(0, 3), t(1, 'a'))
  c = part(c, 'resistor', t(1, 'b'), t(5, 'a'))
  c = part(c, 'led', t(5, 'b'), t(10, 'a'))
  c = kind === 'button' ? addPart(c, 'button', buttonPins(t(10, 'c'))!) : part(c, 'switch', t(10, 'b'), t(10, 'g'))
  c = wire(c, t(10, 'h'), R(1, 3))
  return { c, id: lastId(c) }
}

describe('buttons and switches', () => {
  it('a push button lights the LED only while it is pressed', () => {
    const { c, id } = withGate('button')
    expect(led(c).on).toBe(false)
    expect(led(c, { [id]: true }).on).toBe(true)
    expect(led(c, { [id]: false }).on).toBe(false)
  })

  it('a switch lights the LED while it is closed', () => {
    const { c, id } = withGate('switch')
    expect(led(c).on).toBe(false)
    expect(led(c, { [id]: true }).on).toBe(true)
  })

  it('a closed switch joins its two columns, an open one does not', () => {
    const c = part(emptyCircuit(), 'switch', t(3, 'a'), t(9, 'a'))
    const id = lastId(c)
    expect(isConnected(c, t(3, 'b'), t(9, 'c'))).toBe(false)
    expect(isConnected(c, t(3, 'b'), t(9, 'c'), { [id]: true })).toBe(true)
  })

  it('a push button always joins the legs on one side, and the two sides only while pressed', () => {
    const c = addPart(emptyCircuit(), 'button', buttonPins(t(10, 'c'))!)
    const id = lastId(c)
    expect(isConnected(c, t(10, 'a'), t(12, 'b'))).toBe(true)
    expect(isConnected(c, t(10, 'g'), t(12, 'j'))).toBe(true)
    expect(isConnected(c, t(10, 'a'), t(10, 'g'))).toBe(false)
    expect(isConnected(c, t(10, 'a'), t(12, 'g'), { [id]: true })).toBe(true)
  })
})

describe('power mistakes', () => {
  it('marks every hole of a net that joins 5 V and ground', () => {
    const c = wire(powered(), R(0, 5), R(1, 5))
    const { errors } = simulate(c, {})
    expect(errors).toHaveLength(1)
    expect(errors[0].message).toMatch(/ground/)
    expect(errors[0].holes).toContain(R(1, 40))
  })

  it('reports nothing for a healthy circuit', () => {
    expect(simulate(powered(), {}).errors).toEqual([])
  })
})
