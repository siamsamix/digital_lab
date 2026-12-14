import type { ReactElement } from 'react'
import { PITCH, type Hole } from '../core/breadboard'
import type { Part } from '../core/circuit'
import { formatFarads, formatOhms } from '../core/parts'
import type { Sim } from '../core/simulate'
import { getChip } from '../ics/registry'

export const MARGIN = 6 * PITCH // room on the left for the power supplies

interface Props {
  part: Part
  pos: Map<string, Hole>
  sim: Sim
  active: boolean // switch closed, or button pressed
  selected: boolean
  slot: number // which supply this is, counting from the top
  onToggle(): void
  onPress(down: boolean): void
}

export function PartView({ part, pos, sim, active, selected, slot, onToggle, onPress }: Props) {
  const h = part.pins.map(id => pos.get(id))
  if (h.some(p => !p)) return null
  const [a, b, , d] = h as Hole[]
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const turn = `translate(${mx} ${my}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`
  const cls = selected ? 'part sel' : 'part'
  // Each leg and each lead has a larger invisible shape over it, so a part is easy to click and drag.
  const legs = h.map((p, i) => (
    <g key={i} data-pin={i}>
      <circle className="leg" cx={p!.x} cy={p!.y} r={2.4} />
      <circle className="pick" cx={p!.x} cy={p!.y} r={7} />
    </g>
  ))
  const lead = (
    <>
      <line className="pick" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <line className="lead" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
    </>
  )

  if (part.kind === 'resistor') {
    const body = Math.min(30, Math.max(Math.hypot(b.x - a.x, b.y - a.y) - 8, 8))
    return (
      <g data-item={part.id} className={cls}>
        {lead}
        <rect className="res" transform={turn} x={-body / 2} y={-4.5} width={body} height={9} rx={4} />
        {legs}
      </g>
    )
  }

  if (part.kind === 'capacitor') {
    const body = Math.min(26, Math.max(Math.hypot(b.x - a.x, b.y - a.y) - 8, 8))
    return (
      <g data-item={part.id} className={cls}>
        {lead}
        <rect className="cap" transform={turn} x={-body / 2} y={-6} width={body} height={12} rx={3} />
        {legs}
      </g>
    )
  }

  if (part.kind === 'led') {
    const s = sim.leds[part.id]
    const col = part.color ?? '#ff4d4d'
    return (
      <g data-item={part.id} className={cls}>
        {lead}
        {s?.on && <circle cx={mx} cy={my} r={15} fill={col} opacity={0.4} />}
        <circle className="led-body" cx={mx} cy={my} r={7} fill={col} opacity={s?.on ? 1 : 0.45} />
        <text className="tag" x={a.x + 6} y={a.y - 6}>+</text>
        {legs}
        {s?.noResistor && (
          <g transform={`translate(${mx + 11} ${my - 12})`}>
            <title>No resistor in series: too much current</title>
            <path className="warn" d="M0,-8 L8,6 L-8,6 Z" />
            <text className="warn-mark" y={4.5}>!</text>
          </g>
        )}
      </g>
    )
  }

  if (part.kind === 'switch')
    return (
      <g data-item={part.id} className={cls}>
        {lead}
        <g transform={turn}>
          <rect className="sw-body" x={-15} y={-9} width={30} height={18} rx={3} />
          <line className="lever" x1={-9} y1={0} x2={9} y2={active ? 0 : -8} />
          <rect className="hit" x={-11} y={-6} width={22} height={12} onClick={e => { e.stopPropagation(); onToggle() }} />
        </g>
        {legs}
      </g>
    )

  if (part.kind === 'button') {
    const cx = (a.x + d.x) / 2
    const cy = (a.y + d.y) / 2
    return (
      <g data-item={part.id} className={cls}>
        <rect className="btn-body" x={cx - 19} y={cy - 24} width={38} height={48} rx={6} />
        <circle
          className={active ? 'btn-cap down' : 'btn-cap'} cx={cx} cy={cy} r={active ? 9 : 11}
          onMouseDown={e => { e.stopPropagation(); onPress(true) }}
          onMouseUp={() => onPress(false)}
          onClick={e => e.stopPropagation()}
        />
        {legs}
      </g>
    )
  }

  if (part.kind === 'ic') {
    const def = part.chip ? getChip(part.chip) : undefined
    const st = sim.ics[part.id]
    const half = part.pins.length / 2
    const rowE = h[h.length - 1]!.y
    const x0 = a.x - 9
    const x1 = h[half - 1]!.x + 9
    const top = rowE - 8
    const mid = (rowE + a.y) / 2
    return (
      <g data-item={part.id} className={st && !st.powered ? `${cls} ic-bad` : cls}>
        <title>{def ? `${def.id}: ${def.name}` : part.chip}</title>
        <rect className="ic-body" x={x0} y={top} width={x1 - x0} height={a.y + 8 - top} rx={3} />
        <path className="ic-notch" d={`M${x0},${mid - 5} a5,5 0 0 1 0,10`} />
        <text className="ic-text" x={(x0 + x1) / 2} y={mid}>{part.chip}</text>
        {st && !st.powered && <text className="ic-warn" x={(x0 + x1) / 2} y={mid + 8}>NO POWER</text>}
        {st?.problem && <text className="ic-warn" x={(x0 + x1) / 2} y={mid + 8}>CHECK WIRING<title>{st.problem}</title></text>}
        {h.map((p, i) => (
          <text key={i} className="ic-pin" x={p!.x} y={i < half ? p!.y - 7 : p!.y + 10}>{i + 1}</text>
        ))}
        {legs}
        {st?.floating.map(pin => (
          <circle key={pin} className="float" cx={h[pin - 1]!.x} cy={h[pin - 1]!.y} r={6}>
            <title>Floating input: reads HIGH</title>
          </circle>
        ))}
      </g>
    )
  }

  // supply: a block in the left margin, with a red 5 V lead and a black ground lead to the board
  const bx = -MARGIN + 6
  const by = 14 + slot * 64
  const cable = (ty: number, p: Hole, x: number) => `${bx + 46},${ty} ${x},${ty} ${x},${p.y} ${p.x},${p.y}`
  return (
    <g data-item={part.id} className={cls}>
      <polyline className="pick" points={cable(by + 12, a, -14)} />
      <polyline className="lead lead-red" points={cable(by + 12, a, -14)} />
      <polyline className="pick" points={cable(by + 30, b, -7)} />
      <polyline className="lead lead-black" points={cable(by + 30, b, -7)} />
      <rect className="supply-body" x={bx} y={by} width={46} height={42} rx={5} />
      <text className="supply-text" x={bx + 23} y={by + 26}>5 V</text>
      {legs}
    </g>
  )
}

/**
 * The values of resistors and capacitors, drawn above the wires so they can be read.
 * A label that would cover another one is moved to a free place nearby.
 */
export function Labels({ parts, pos }: { parts: Part[]; pos: Map<string, Hole> }) {
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
  const labels: ReactElement[] = []
  for (const p of parts) {
    const text = p.kind === 'resistor' ? formatOhms(p.ohms ?? 0) : p.kind === 'capacitor' ? formatFarads(p.farads ?? 0) : ''
    const a = pos.get(p.pins[0])
    const b = pos.get(p.pins[1])
    if (!text || !a || !b) continue
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const w = text.length * 5.8 + 4
    const upright = Math.abs(b.y - a.y) > Math.abs(b.x - a.x)
    // [x, baseline y] of each place to try: beside a part that stands upright, above or below one that lies flat
    const spots = upright
      ? [[mx + 13, my + 3], [mx + 13, my - 11], [mx + 13, my + 17], [mx - 13 - w, my + 3]]
      : [[mx, my - 13], [mx, my + 17], [mx, my - 27], [mx, my + 31]]
    const box = ([x, y]: number[]) => ({ x0: upright ? x : x - w / 2, x1: upright ? x + w : x + w / 2, y0: y - 9, y1: y + 3 })
    const clear = (s: number[]) => !placed.some(r => { const q = box(s); return q.x0 < r.x1 && q.x1 > r.x0 && q.y0 < r.y1 && q.y1 > r.y0 })
    const spot = spots.find(clear) ?? spots[0]
    placed.push(box(spot))
    labels.push(<text key={p.id} className="tag value" x={spot[0]} y={spot[1]} style={{ textAnchor: upright ? 'start' : 'middle' }}>{text}</text>)
  }
  return <g>{labels}</g>
}
