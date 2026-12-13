// Moving a placed part: where its pins would go. Pure TypeScript.
import { allHoles, type HoleId } from './breadboard'
import { occupiedHoles, type Circuit } from './circuit'

const taken = (c: Circuit, id: string) => occupiedHoles({ ...c, parts: c.parts.filter(p => p.id !== id) })

/**
 * The part's pins after sliding the whole part by (dx, dy) drawing units, which should be whole pitches.
 * Null if any pin would not land on a free hole, so a chip can only slide along its row.
 */
export function slidePins(c: Circuit, id: string, dx: number, dy: number): HoleId[] | null {
  const part = c.parts.find(p => p.id === id)
  if (!part) return null
  const holes = allHoles(c.boards)
  const at = new Map(holes.map(h => [`${Math.round(h.x)},${Math.round(h.y)}`, h.id]))
  const pos = new Map(holes.map(h => [h.id, h]))
  const busy = taken(c, id)
  const pins: HoleId[] = []
  for (const pin of part.pins) {
    const from = pos.get(pin)
    const to = from && at.get(`${Math.round(from.x + dx)},${Math.round(from.y + dy)}`)
    if (!to || busy.has(to) || pins.includes(to)) return null
    pins.push(to)
  }
  return pins
}

/** The part's pins after moving just pin `k` to `hole`, or null if that hole is not free. */
export function movePin(c: Circuit, id: string, k: number, hole: HoleId): HoleId[] | null {
  const part = c.parts.find(p => p.id === id)
  if (!part || taken(c, id).has(hole) || part.pins.some((p, i) => i !== k && p === hole)) return null
  return part.pins.map((p, i) => (i === k ? hole : p))
}
