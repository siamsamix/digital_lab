import { describe, expect, it } from 'vitest'
import { railId, terminalId as t } from './breadboard'
import { addBoard, addWire, emptyCircuit, holesInNet, isConnected, recolorWire, removeWire, type Circuit } from './circuit'
import { commit, newHistory, undo } from './history'

const wire = (c: Circuit, a: string, b: string) => addWire(c, a, b, [], '#d64545')

describe('connections', () => {
  it('connects nothing across columns until a wire is added', () => {
    const c = emptyCircuit()
    expect(isConnected(c, t('b1', 5, 'a'), t('b1', 5, 'e'))).toBe(true)
    expect(isConnected(c, t('b1', 5, 'a'), t('b1', 20, 'a'))).toBe(false)
  })

  it('a wire joins the whole strip at each end', () => {
    const c = wire(emptyCircuit(), t('b1', 5, 'a'), t('b1', 20, 'f'))
    expect(isConnected(c, t('b1', 5, 'e'), t('b1', 20, 'j'))).toBe(true)
    expect(isConnected(c, t('b1', 5, 'e'), t('b1', 20, 'e'))).toBe(false)
    expect(isConnected(c, t('b1', 5, 'f'), t('b1', 20, 'f'))).toBe(false)
  })

  it('follows a chain of wires', () => {
    let c = wire(emptyCircuit(), t('b1', 5, 'a'), t('b1', 6, 'a'))
    c = wire(c, t('b1', 6, 'c'), t('b1', 7, 'f'))
    expect(isConnected(c, t('b1', 5, 'b'), t('b1', 7, 'j'))).toBe(true)
  })

  it('a wire can join two boards', () => {
    let c = addBoard(emptyCircuit())
    expect(c.boards).toEqual(['b1', 'b2'])
    expect(isConnected(c, railId('b1', 0, 0), railId('b2', 0, 10))).toBe(false)
    c = wire(c, railId('b1', 0, 3), railId('b2', 0, 40))
    expect(isConnected(c, railId('b1', 0, 49), railId('b2', 0, 0))).toBe(true)
  })

  it('removing a wire breaks the connection', () => {
    const c = wire(emptyCircuit(), t('b1', 5, 'a'), t('b1', 20, 'a'))
    const w = c.wires[0].id
    expect(isConnected(removeWire(c, w), t('b1', 5, 'a'), t('b1', 20, 'a'))).toBe(false)
  })

  it('lists every hole in a net', () => {
    let c = emptyCircuit()
    expect(holesInNet(c, t('b1', 5, 'a'))).toHaveLength(5)
    c = wire(c, t('b1', 5, 'a'), t('b1', 9, 'f'))
    const net = holesInNet(c, t('b1', 5, 'a'))
    expect(net).toHaveLength(10)
    expect(net).toContain(t('b1', 9, 'j'))
    expect(holesInNet(c, railId('b1', 2, 0))).toHaveLength(50)
  })

  it('ignores a wire that starts and ends in the same hole', () => {
    const c = emptyCircuit()
    expect(wire(c, t('b1', 5, 'a'), t('b1', 5, 'a'))).toBe(c)
  })

  it('recolours a wire without changing connections', () => {
    const c = wire(emptyCircuit(), t('b1', 5, 'a'), t('b1', 6, 'a'))
    const r = recolorWire(c, c.wires[0].id, '#000000')
    expect(r.wires[0].color).toBe('#000000')
    expect(isConnected(r, t('b1', 5, 'a'), t('b1', 6, 'a'))).toBe(true)
  })
})

describe('undo', () => {
  it('goes back one step at a time and stops at the start', () => {
    const c0 = emptyCircuit()
    const c1 = addBoard(c0)
    const c2 = wire(c1, t('b1', 1, 'a'), t('b1', 2, 'a'))
    let h = commit(commit(newHistory(c0), c1), c2)
    h = undo(h)
    expect(h.present).toBe(c1)
    h = undo(undo(h))
    expect(h.present).toBe(c0)
  })

  it('does not record a step when nothing changed', () => {
    const c = emptyCircuit()
    expect(commit(newHistory(c), c).past).toHaveLength(0)
  })
})
