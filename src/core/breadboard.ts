// One 830-point breadboard: where its holes are, and which holes are joined inside the board.
// Pure TypeScript: no React, no browser code.

export type HoleId = string
export interface Hole { id: HoleId; x: number; y: number }

export const PITCH = 14 // drawing units between neighbouring holes (0.1 inch on a real board)
export const COLS = 63
export const RAILS = 4 // two along the top, two along the bottom
export const RAIL_HOLES = 50
export const BOARD_W = 66 * PITCH
export const BOARD_H = 20 * PITCH
export const BOARD_GAP = 2 * PITCH
export const ROW_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
export const ROW_Y = [4.5, 5.5, 6.5, 7.5, 8.5, 11.5, 12.5, 13.5, 14.5, 15.5] // pitches below the board top; e to f is 0.3 inch so a DIP chip fits
export const RAIL_Y = [1.5, 2.5, 17.5, 18.5]
export const RAIL_SIGN = ['+', '−', '−', '+']

// Hole ids: "b1:12c" is board 1, column 12, row c. "b1:R0.17" is board 1, rail 0, hole 17.
export const terminalId = (board: string, col: number, row: string): HoleId => `${board}:${col}${row}`
export const railId = (board: string, rail: number, i: number): HoleId => `${board}:R${rail}.${i}`
export const boardTop = (index: number) => index * (BOARD_H + BOARD_GAP)

/** Every hole of one board. `index` is the board's place in the vertical stack. */
export function boardHoles(board: string, index = 0): Hole[] {
  const top = boardTop(index)
  const holes: Hole[] = []
  for (let c = 1; c <= COLS; c++)
    ROW_NAMES.forEach((r, k) =>
      holes.push({ id: terminalId(board, c, r), x: (c + 1) * PITCH, y: top + ROW_Y[k] * PITCH }))
  for (let r = 0; r < RAILS; r++)
    for (let i = 0; i < RAIL_HOLES; i++)
      holes.push({ id: railId(board, r, i), x: (4 + i + Math.floor(i / 5)) * PITCH, y: top + RAIL_Y[r] * PITCH })
  return holes
}

export const allHoles = (boards: string[]): Hole[] => boards.flatMap((b, i) => boardHoles(b, i))

/**
 * The strip a hole belongs to. Holes with the same strip are joined inside the board:
 * rows a-e of one column, rows f-j of one column (the centre gap separates them), or a whole power rail.
 */
export function stripKey(id: HoleId): string {
  const t = /^(.+):(\d+)([a-j])$/.exec(id)
  if (t) return `${t[1]}:${t[2]}${t[3] < 'f' ? 'T' : 'B'}`
  const r = /^(.+):R(\d)\.\d+$/.exec(id)
  if (r) return `${r[1]}:R${r[2]}`
  throw new Error(`Not a hole id: ${id}`)
}

/** True if `id` names a hole on one of `boards`. */
export function isHole(id: string, boards: string[]): boolean {
  const t = /^(.+):(\d+)([a-j])$/.exec(id)
  if (t) return boards.includes(t[1]) && +t[2] >= 1 && +t[2] <= COLS
  const r = /^(.+):R(\d)\.(\d+)$/.exec(id)
  return !!r && boards.includes(r[1]) && +r[2] < RAILS && +r[3] < RAIL_HOLES
}

/** Plain-language name for a hole, shown in the status bar. */
export function describeHole(id: HoleId): string {
  const t = /^b(\d+):(\d+)([a-j])$/.exec(id)
  if (t) return `Board ${t[1]}, column ${t[2]}, row ${t[3]}`
  const r = /^b(\d+):R(\d)\.(\d+)$/.exec(id)
  return r ? `Board ${r[1]}, ${['top +', 'top −', 'bottom −', 'bottom +'][+r[2]]} rail, hole ${+r[3] + 1}` : id
}
