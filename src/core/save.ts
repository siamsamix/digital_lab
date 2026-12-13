// Saving a circuit as text and reading it back. Pure TypeScript.
// Anything read back is checked first, because a file (or old browser data) can hold anything.
import { isHole } from './breadboard'
import type { Circuit, Inputs, Part, Point, Wire } from './circuit'

export const FORMAT = 'digital-lab-simulator'
export const VERSION = 1 // change the format only by adding fields, or bump this and convert old files in parseSave
const PINS: Record<string, number> = { resistor: 2, capacitor: 2, led: 2, switch: 2, supply: 2, button: 4 }
const HEX = /^#[0-9a-f]{3,8}$/i
const LIMITS = { boards: 20, wires: 2000, parts: 500, bends: 100 }

export interface Loaded { circuit: Circuit; switches: Inputs }

/** The circuit, and which switches are closed, as text. */
export function serialize(c: Circuit, inputs: Inputs): string {
  const switches = Object.fromEntries(c.parts.filter(p => p.kind === 'switch' && inputs[p.id]).map(p => [p.id, true]))
  return JSON.stringify({ format: FORMAT, version: VERSION, boards: c.boards, wires: c.wires, parts: c.parts, switches }, null, 1)
}

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const positive = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0
const colour = (x: unknown, fallback: string) => (typeof x === 'string' && HEX.test(x) ? x : fallback)
const point = (b: unknown): Point | null =>
  isObj(b) && typeof b.x === 'number' && typeof b.y === 'number' && Number.isFinite(b.x) && Number.isFinite(b.y) ? { x: b.x, y: b.y } : null

/** Reads saved text back into a circuit, or says what is wrong with it. */
export function parseSave(text: string): Loaded | { error: string } {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { error: 'This is not a circuit file: it is not readable data.' } }
  if (!isObj(raw) || raw.format !== FORMAT) return { error: 'This file is not from Digital Lab Simulator.' }
  if (typeof raw.version !== 'number' || raw.version > VERSION) return { error: 'This file was saved by a newer version of the simulator.' }
  const boards = raw.boards
  if (!Array.isArray(boards) || boards.length < 1 || boards.length > LIMITS.boards || !boards.every((b, i) => b === `b${i + 1}`))
    return { error: 'The boards in this file are not valid.' }
  const wiresIn: unknown[] = Array.isArray(raw.wires) ? raw.wires : []
  const partsIn: unknown[] = Array.isArray(raw.parts) ? raw.parts : []
  if (wiresIn.length > LIMITS.wires || partsIn.length > LIMITS.parts) return { error: 'This file holds more than the simulator can open.' }

  const names = new Set<string>()
  const used = new Set<string>()
  const hole = (h: unknown): h is string => typeof h === 'string' && isHole(h, boards)

  const wires: Wire[] = []
  for (const w of wiresIn) {
    const bends = isObj(w) && Array.isArray(w.bends) ? w.bends.map(point) : []
    if (!isObj(w) || typeof w.id !== 'string' || !/^w\d+$/.test(w.id) || names.has(w.id) || !hole(w.from) || !hole(w.to)
      || bends.length > LIMITS.bends || bends.includes(null)) return { error: 'A wire in this file is not valid.' }
    names.add(w.id)
    wires.push({ id: w.id, from: w.from, to: w.to, bends: bends as Point[], color: colour(w.color, '#d64545') })
  }

  const parts: Part[] = []
  for (const p of partsIn) {
    const bad = (why: string) => ({ error: `A part in this file is not valid: ${why}.` })
    if (!isObj(p) || typeof p.id !== 'string' || !/^p\d+$/.test(p.id) || names.has(p.id)) return bad('its name')
    const kind = p.kind
    if (typeof kind !== 'string' || !(kind === 'ic' || kind in PINS)) return bad('its kind')
    const pins: unknown[] = Array.isArray(p.pins) ? p.pins : []
    if (kind === 'ic' ? pins.length < 4 || pins.length > 40 || pins.length % 2 : pins.length !== PINS[kind]) return bad('its pins')
    if (!pins.every(hole) || new Set(pins).size !== pins.length || pins.some(h => used.has(h as string))) return bad('its holes')
    if (kind === 'ic' && (typeof p.chip !== 'string' || !p.chip || p.chip.length > 20)) return bad('its chip')
    names.add(p.id)
    for (const h of pins as string[]) used.add(h)
    const part: Part = { id: p.id, kind: kind as Part['kind'], pins: pins as string[] }
    if (kind === 'resistor') part.ohms = positive(p.ohms) ? p.ohms : 220
    if (kind === 'capacitor') part.farads = positive(p.farads) ? p.farads : 10e-6
    if (kind === 'led') part.color = colour(p.color, '#ff4d4d')
    if (kind === 'ic') part.chip = p.chip as string
    parts.push(part)
  }

  const switches: Inputs = {}
  if (isObj(raw.switches)) for (const p of parts) if (p.kind === 'switch' && raw.switches[p.id] === true) switches[p.id] = true
  const nextId = Math.max(0, ...[...names].map(id => Number(id.slice(1)))) + 1
  return { circuit: { boards: boards as string[], wires, parts, nextId }, switches }
}
