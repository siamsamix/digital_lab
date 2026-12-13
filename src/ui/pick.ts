import type { Hole } from '../core/breadboard'
import type { Point } from '../core/circuit'

export const EXACT = 4 // a click this close to a free hole starts a wire, even with a part or wire drawn over it

/**
 * What a plain click does when no part tool is armed. `hole` is the hole the pointer snaps to, `taken` the holes
 * that hold a part's leg, and `item` the part or wire under the pointer.
 */
export function resolveClick(hole: Hole | null, p: Point, taken: Set<string>, item: string | null): { wire: string } | { select: string | null } {
  const free = hole !== null && !taken.has(hole.id)
  const exact = hole !== null && (hole.x - p.x) ** 2 + (hole.y - p.y) ** 2 <= EXACT * EXACT
  if (hole && free && exact) return { wire: hole.id }
  if (item) return { select: item }
  if (hole && free) return { wire: hole.id }
  return { select: null }
}
