import { memo, useMemo } from 'react'
import { BOARD_H, BOARD_W, COLS, PITCH, RAIL_SIGN, RAIL_Y, ROW_NAMES, ROW_Y, boardHoles, boardTop } from '../core/breadboard'

// Colour lines beside each rail: [pitches below the board top, kind]
const RAIL_LINES: [number, string][] = [[0.8, 'plus'], [3.2, 'minus'], [16.8, 'minus'], [19.2, 'plus']]
const COL_LABELS = Array.from({ length: COLS }, (_, i) => i + 1).filter(c => c === 1 || c % 5 === 0)

/** One board, drawn. It never changes while you work, so React skips redrawing it. */
export const Breadboard = memo(function Breadboard({ id, index }: { id: string; index: number }) {
  const top = boardTop(index)
  const holes = useMemo(() => boardHoles(id, index), [id, index])
  return (
    <g>
      <rect className="board" x={0} y={top} width={BOARD_W} height={BOARD_H} rx={9} />
      <rect className="channel" x={PITCH} y={top + 9.65 * PITCH} width={BOARD_W - 2 * PITCH} height={0.7 * PITCH} rx={2} />
      {RAIL_LINES.map(([y, kind]) => (
        <line key={y} className={kind} x1={3.6 * PITCH} x2={62.4 * PITCH} y1={top + y * PITCH} y2={top + y * PITCH} />
      ))}
      {holes.map(h => <rect key={h.id} className="hole" x={h.x - 3} y={h.y - 3} width={6} height={6} rx={1.2} />)}
      {ROW_NAMES.map((r, k) => (
        <text key={r} className="label" x={PITCH * 1.1} y={top + ROW_Y[k] * PITCH + 2.5}>{r}</text>
      ))}
      {COL_LABELS.map(c => (
        <text key={c} className="label" x={(c + 1) * PITCH} y={top + 3.95 * PITCH}>{c}</text>
      ))}
      {RAIL_Y.map((y, r) => (
        <text key={r} className="label" x={PITCH * 2.6} y={top + y * PITCH + 2.5}>{RAIL_SIGN[r]}</text>
      ))}
    </g>
  )
})
