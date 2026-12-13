import { describe, expect, it } from 'vitest'
import { railId, terminalId as t } from './breadboard'
import { addBoard, addPart, addWire, emptyCircuit } from './circuit'
import { buttonPins, dipPins } from './parts'
import { parseSave, serialize } from './save'

/** A circuit with every kind of part, a wire with bends, and two boards. */
function sample() {
  let c = addBoard(emptyCircuit())
  c = addPart(c, 'supply', [railId('b1', 0, 0), railId('b1', 1, 0)])
  c = addPart(c, 'resistor', [railId('b1', 0, 3), t('b1', 5, 'a')], { ohms: 330 })
  c = addPart(c, 'led', [t('b1', 5, 'b'), t('b2', 9, 'a')], { color: '#38d66b' })
  c = addPart(c, 'switch', [t('b1', 20, 'a'), t('b1', 24, 'a')])
  const sw = c.parts[c.parts.length - 1].id
  c = addPart(c, 'button', buttonPins(t('b1', 30, 'c'))!)
  c = addPart(c, 'capacitor', [t('b2', 2, 'a'), t('b2', 6, 'a')], { farads: 10e-6 })
  c = addPart(c, 'ic', dipPins(t('b2', 20, 'a'), 14)!, { chip: '7400' })
  c = addWire(c, t('b1', 9, 'a'), t('b2', 9, 'b'), [{ x: 120, y: 80 }, { x: 140, y: 80 }], '#3b6fd4')
  return { c, sw }
}
const edit = (change: (o: any) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const o = JSON.parse(serialize(sample().c, {}))
  change(o)
  return parseSave(JSON.stringify(o))
}

describe('saving a circuit', () => {
  it('reads back exactly what was saved, including closed switches', () => {
    const { c, sw } = sample()
    expect(parseSave(serialize(c, { [sw]: true }))).toEqual({ circuit: c, switches: { [sw]: true } })
  })

  it('does not save buttons that are held down, only switches', () => {
    const { c } = sample()
    const button = c.parts.find(p => p.kind === 'button')!.id
    expect(parseSave(serialize(c, { [button]: true }))).toMatchObject({ switches: {} })
  })

  it('saves an empty board', () => {
    expect(parseSave(serialize(emptyCircuit(), {}))).toEqual({ circuit: emptyCircuit(), switches: {} })
  })

  it('ignores extra fields and works out the next name itself', () => {
    const r = edit(o => { o.note = 'hello'; o.nextId = 1 })
    expect('error' in r).toBe(false)
    if (!('error' in r)) expect(r.circuit.nextId).toBe(sample().c.nextId)
  })

  it('swaps a colour it does not trust for a plain one', () => {
    const r = edit(o => { o.wires[0].color = 'url(http://example.com/x)'; o.parts[2].color = 'red' })
    if ('error' in r) throw new Error(r.error)
    expect(r.circuit.wires[0].color).toBe('#d64545')
    expect(r.circuit.parts[2].color).toBe('#ff4d4d')
  })
})

describe('reading a file that is wrong', () => {
  it('says so for text that is not data at all', () => {
    expect(parseSave('hello')).toMatchObject({ error: expect.stringMatching(/not a circuit file/) })
    expect(parseSave('')).toMatchObject({ error: expect.any(String) })
    expect(parseSave('[1, 2]')).toMatchObject({ error: expect.stringMatching(/not from/) })
  })

  const cases: [string, (o: any) => void, RegExp][] = [ // eslint-disable-line @typescript-eslint/no-explicit-any
    ['it is from another program', o => { o.format = 'other' }, /not from/],
    ['it is from a newer version', o => { o.version = 99 }, /newer/],
    ['the boards are out of order', o => { o.boards = ['b2', 'b1'] }, /boards/],
    ['a wire goes to a missing board', o => { o.wires[0].to = 'b9:5a' }, /wire/],
    ['a wire has bends that are not numbers', o => { o.wires[0].bends = [{ x: 'a', y: 1 }] }, /wire/],
    ['a part is in a hole off the board', o => { o.parts[1].pins[0] = 'b1:64a' }, /part/],
    ['a part is of an unknown kind', o => { o.parts[1].kind = 'rocket' }, /part/],
    ['a part has the wrong number of pins', o => { o.parts[1].pins.pop() }, /part/],
    ['two parts share a hole', o => { o.parts[2].pins[0] = o.parts[1].pins[0] }, /part/],
    ['two parts have the same name', o => { o.parts[2].id = o.parts[1].id }, /part/],
    ['a chip has no name', o => { o.parts[6].chip = '' }, /part/],
  ]
  it.each(cases)('says what is wrong when %s', (_why, change, message) => {
    const r = edit(change)
    expect(r).toMatchObject({ error: expect.stringMatching(message) })
  })
})
