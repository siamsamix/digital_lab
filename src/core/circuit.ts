// The circuit: boards, wires and parts, plus "which holes are connected". Pure TypeScript.
import { allHoles, stripKey, type HoleId } from './breadboard'

export interface Point { x: number; y: number }
export interface Wire { id: string; from: HoleId; to: HoleId; bends: Point[]; color: string }
/** pins: resistor and switch [a, b]; led [anode, cathode]; supply [5 V lead, ground lead]; button [e, e+2, f, f+2]. */
export type PartKind = 'resistor' | 'led' | 'switch' | 'button' | 'supply' | 'ic' | 'capacitor'
export interface Part { id: string; kind: PartKind; pins: HoleId[]; ohms?: number; farads?: number; color?: string; chip?: string }
export interface Circuit { boards: string[]; wires: Wire[]; parts: Part[]; nextId: number }
/** Live states by part id: a switch is closed, a button is pressed. Not part of undo. */
export type Inputs = Record<string, boolean>

export const emptyCircuit = (): Circuit => ({ boards: ['b1'], wires: [], parts: [], nextId: 1 })

// Boards are only ever added at the bottom, so "b" + count is always a new name.
export const addBoard = (c: Circuit): Circuit => ({ ...c, boards: [...c.boards, `b${c.boards.length + 1}`] })

export function addWire(c: Circuit, from: HoleId, to: HoleId, bends: Point[], color: string): Circuit {
  if (from === to) return c
  const wire: Wire = { id: `w${c.nextId}`, from, to, bends, color }
  return { ...c, wires: [...c.wires, wire], nextId: c.nextId + 1 }
}

export function addPart(c: Circuit, kind: PartKind, pins: HoleId[], extra: { ohms?: number; farads?: number; color?: string; chip?: string } = {}): Circuit {
  const part: Part = { id: `p${c.nextId}`, kind, pins, ...extra }
  return { ...c, parts: [...c.parts, part], nextId: c.nextId + 1 }
}

export const removeWire = (c: Circuit, id: string): Circuit => ({ ...c, wires: c.wires.filter(w => w.id !== id) })
/** Removes a wire or a part. */
export const removeItem = (c: Circuit, id: string): Circuit =>
  ({ ...c, wires: c.wires.filter(w => w.id !== id), parts: c.parts.filter(p => p.id !== id) })

export const recolorWire = (c: Circuit, id: string, color: string): Circuit =>
  ({ ...c, wires: c.wires.map(w => (w.id === id ? { ...w, color } : w)) })

export const updatePart = (c: Circuit, id: string, patch: Partial<Part>): Circuit =>
  ({ ...c, parts: c.parts.map(p => (p.id === id ? { ...p, ...patch } : p)) })

export const occupiedHoles = (c: Circuit): Set<HoleId> => new Set(c.parts.flatMap(p => p.pins))

/**
 * Returns a function giving the net of any hole. Holes with the same net are electrically joined:
 * by the board, by wires, by a closed switch, and by a push button (its two legs on each side are
 * always joined; the two sides join while it is pressed).
 */
export function buildNets(c: Circuit, inputs: Inputs = {}): (hole: HoleId) => string {
  const parent = new Map<string, string>()
  const find = (k: string): string => {
    const p = parent.get(k) ?? k
    if (p === k) return k
    const root = find(p)
    parent.set(k, root)
    return root
  }
  const join = (a: HoleId, b: HoleId) => parent.set(find(stripKey(a)), find(stripKey(b)))
  for (const w of c.wires) join(w.from, w.to)
  for (const p of c.parts) {
    if (p.kind === 'switch' && inputs[p.id]) join(p.pins[0], p.pins[1])
    if (p.kind === 'button') {
      join(p.pins[0], p.pins[1])
      join(p.pins[2], p.pins[3])
      if (inputs[p.id]) join(p.pins[0], p.pins[2])
    }
  }
  return hole => find(stripKey(hole))
}

export function isConnected(c: Circuit, a: HoleId, b: HoleId, inputs: Inputs = {}): boolean {
  const net = buildNets(c, inputs)
  return net(a) === net(b)
}

/** Every hole joined to `hole`, including itself. */
export function holesInNet(c: Circuit, hole: HoleId, inputs: Inputs = {}): HoleId[] {
  const net = buildNets(c, inputs)
  const target = net(hole)
  return allHoles(c.boards).filter(h => net(h.id) === target).map(h => h.id)
}
