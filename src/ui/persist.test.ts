import { afterEach, describe, expect, it, vi } from 'vitest'
import { addPart, emptyCircuit } from '../core/circuit'
import { serialize } from '../core/save'
import { clearSaved, loadSaved, saveNow } from './persist'

const storage = (data: Record<string, string> = {}) =>
  vi.stubGlobal('localStorage', { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v }, removeItem: (k: string) => { delete data[k] } })
afterEach(() => vi.unstubAllGlobals())

describe('the circuit kept in this browser', () => {
  it('is loaded back after it was saved', () => {
    storage()
    const c = addPart(emptyCircuit(), 'resistor', ['b1:5a', 'b1:9a'], { ohms: 470 })
    expect(saveNow(serialize(c, {}))).toBe(true)
    expect(loadSaved().loaded?.circuit).toEqual(c)
  })

  it('starts blank when nothing was saved', () => {
    storage()
    expect(loadSaved()).toEqual({ loaded: null, note: '' })
  })

  it('says so when what was saved cannot be read', () => {
    storage({ 'digital-lab-simulator.circuit': '{"broken":' })
    const r = loadSaved()
    expect(r.loaded).toBeNull()
    expect(r.note).toMatch(/could not be read/)
  })

  it('copes with storage that is blocked', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } })
    expect(loadSaved()).toEqual({ loaded: null, note: '' })
    expect(saveNow('x')).toBe(false)
  })
})

describe('forgetting the saved circuit', () => {
  it('leaves nothing to load, even when storage is blocked', () => {
    storage()
    saveNow(serialize(emptyCircuit(), {}))
    clearSaved()
    expect(loadSaved().loaded).toBeNull()
    vi.stubGlobal('localStorage', { removeItem() { throw new Error('blocked') } })
    expect(() => clearSaved()).not.toThrow()
  })
})
