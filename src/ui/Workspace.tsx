import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { BOARD_GAP, BOARD_H, BOARD_W, PITCH, allHoles, describeHole, type Hole } from '../core/breadboard'
import { buildNets, occupiedHoles, type Point } from '../core/circuit'
import { Breadboard } from './Breadboard'
import { Labels, MARGIN, PartView } from './Parts'
import { NAME } from './Editor'
import { resolveClick } from './pick'
import { MAX_HZ, useApp, type Tool } from './store'
import { MAX_ZOOM, MIN_ZOOM, ZOOM_EVENT, zoomBy } from './zoom'

const SNAP = PITCH * 0.55 // how close the pointer must be to a hole to snap to it
const HALF = PITCH / 2
const snapGrid = (p: Point): Point => ({ x: Math.round(p.x / HALF) * HALF, y: Math.round(p.y / HALF) * HALF })
const path = (a: Point, bends: Point[], b: Point) => [a, ...bends, b].map(p => `${p.x},${p.y}`).join(' ')
const PART_BODY = '.res, .led-body, .sw-body, .btn-body, .supply-body, .ic-body, .cap, .pick'
const TWO_LEGS = new Set(['resistor', 'capacitor', 'led', 'switch', 'supply']) // parts whose legs can be dragged apart
const HINT: Record<Tool, [string, string]> = {
  wire: ['Click a hole to start a wire. Click a part or wire to select it, drag a part to move it.', ''],
  resistor: ['Click a hole for one end of the resistor.', 'Now click a hole for the other end.'],
  capacitor: ['Click a hole for one end of the capacitor.', 'Now click a hole for the other end.'],
  led: ['Click a hole for the anode (long leg, +).', 'Now click a hole for the cathode (short leg).'],
  switch: ['Click a hole for one terminal of the switch. Click its lever to flip it.', 'Now click a hole for the other terminal.'],
  button: ['Click a hole: the button straddles the centre gap. Hold its red cap to press.', ''],
  supply: ['Click a hole for the red 5 V lead.', 'Now click a hole for the black ground lead.'],
  ic: ['Click a hole for pin 1. The chip straddles the centre gap, notch to the left.', ''],
}

export function Workspace() {
  const svgRef = useRef<SVGSVGElement>(null)
  const workRef = useRef<HTMLElement>(null)
  const anchor = useRef<{ fx: number; fy: number; cx: number; cy: number } | null>(null) // the point to keep under the pointer while zooming
  const suppress = useRef(false) // the click that follows a press on a part is not a real click: the press already selected it
  const { history, inputs, sim, running, tool, pending, notice, color, selected, draft, drag, zoom,
    startWire, addBend, finishWire, select, place, toggleSwitch, press, dragStart, dragMove } = useApp()
  const circuit = history.present
  const shown = circuit.parts.map(p => (drag && drag.id === p.id ? { ...p, pins: drag.pins } : p)) // a part being dragged is drawn where it would land
  const [pointer, setPointer] = useState<Point | null>(null)

  const holes = useMemo(() => allHoles(circuit.boards), [circuit.boards])
  const pos = useMemo(() => new Map(holes.map(h => [h.id, h])), [holes])
  const nets = useMemo(() => buildNets(circuit, inputs), [circuit, inputs])
  const supplies = shown.filter(p => p.kind === 'supply')
  const taken = useMemo(() => occupiedHoles(circuit), [circuit])
  const fastest = Math.max(0, ...Object.values(sim.timers).map(t => 1 / (t.high + t.low)))

  const toSvg = (e: MouseEvent): Point => {
    const m = svgRef.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: p.x, y: p.y }
  }
  const nearest = (p: Point): Hole | null => {
    let best: Hole | null = null
    let bd = SNAP * SNAP
    for (const h of holes) {
      const d = (h.x - p.x) ** 2 + (h.y - p.y) ** 2
      if (d < bd) { bd = d; best = h }
    }
    return best
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, select, [role="alertdialog"]')) return
      const s = useApp.getState()
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); s.undo() }
      else if (e.key === 'Escape') s.escape()
      else if (e.key === 'Delete' || e.key === 'Backspace') s.deleteSelected()
      else if (!e.ctrlKey && !e.metaKey && (e.key === '+' || e.key === '=')) zoomBy(1.25)
      else if (!e.ctrlKey && !e.metaKey && e.key === '-') zoomBy(0.8)
      else if (!e.ctrlKey && !e.metaKey && e.key === '0') zoomBy(0)
    }
    const release = () => {
      const s = useApp.getState()
      s.releaseAll()
      if (s.drag) s.dragEnd()
      if (suppress.current) setTimeout(() => { suppress.current = false }, 0) // the click comes right after the release
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mouseup', release)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mouseup', release) }
  }, [])

  // Zoom: the buttons and keys send an event. Ctrl or Cmd with the wheel (or a pinch) zooms about the pointer.
  useEffect(() => {
    const work = workRef.current
    const svg = svgRef.current
    if (!work || !svg) return
    const zoomAt = (factor: number, cx: number, cy: number) => {
      const st = useApp.getState()
      if (factor === 0) { st.setZoom(1); work.scrollTo(0, 0); return }
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, st.zoom * factor))
      if (next === st.zoom) return
      const r = svg.getBoundingClientRect()
      anchor.current = { fx: (cx - r.left) / r.width, fy: (cy - r.top) / r.height, cx, cy }
      st.setZoom(next)
    }
    const onZoom = (e: Event) => {
      const r = work.getBoundingClientRect()
      zoomAt((e as CustomEvent<number>).detail, r.left + r.width / 2, r.top + r.height / 2)
    }
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoomAt(Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY)
    }
    window.addEventListener(ZOOM_EVENT, onZoom)
    work.addEventListener('wheel', onWheel, { passive: false })
    return () => { window.removeEventListener(ZOOM_EVENT, onZoom); work.removeEventListener('wheel', onWheel) }
  }, [])

  // After a zoom, scroll so that the point that was under the pointer is still under it.
  useLayoutEffect(() => {
    const a = anchor.current
    anchor.current = null
    const work = workRef.current
    const svg = svgRef.current
    if (!a || !work || !svg) return
    const r = svg.getBoundingClientRect()
    work.scrollLeft += r.left + a.fx * r.width - a.cx
    work.scrollTop += r.top + a.fy * r.height - a.cy
  }, [zoom])

  const onClick = (e: MouseEvent) => {
    if (suppress.current) return
    const p = toSvg(e)
    const hole = nearest(p)
    if (tool !== 'wire') { if (hole) place(hole.id, e.shiftKey); return }
    if (draft) { if (hole) finishWire(hole.id); else addBend(snapGrid(p)); return }
    const act = resolveClick(hole, p, taken, (e.target as Element).closest('[data-item]')?.getAttribute('data-item') ?? null)
    if ('wire' in act) startWire(act.wire)
    else select(act.select)
  }

  // Pressing on a part picks it up. Pressing on a leg of a two-legged part drags just that leg.
  const onMouseDown = (e: MouseEvent) => {
    suppress.current = false
    if (e.button !== 0 || tool !== 'wire' || draft) return
    const el = e.target as Element
    if (!el.closest(PART_BODY)) return
    const part = circuit.parts.find(q => q.id === el.closest('[data-item]')?.getAttribute('data-item'))
    if (!part) return
    const leg = el.closest('[data-pin]')?.getAttribute('data-pin')
    const pin = leg != null && TWO_LEGS.has(part.kind) ? Number(leg) : null
    if (pin === null && part.kind === 'supply') return // the supply block stays put: drag its leads instead
    dragStart(part.id, pin, toSvg(e))
    suppress.current = true // the press selects the part, so the click that follows must not select or deselect anything
  }

  const hover = pointer ? nearest(pointer) : null
  const hoverNet = hover ? nets(hover.id) : null
  const joined = hover ? holes.filter(h => nets(h.id) === hoverNet) : []
  const from = pos.get(draft ? draft.from : pending ?? '')
  const aim = pointer ? (hover ?? snapGrid(pointer)) : null
  const preview = from && aim ? path(from, draft ? draft.bends : [], aim) : null

  const n = circuit.boards.length
  const H = n * BOARD_H + (n - 1) * BOARD_GAP
  const chosen = circuit.parts.find(p => p.id === selected)
  const status = notice || (tool !== 'wire' ? `${HINT[tool][pending ? 1 : 0]} Hold Shift to keep placing.`
    : draft ? 'Click empty space to add a bend, click a hole to finish. Esc cancels.'
    : drag ? 'Drop it on free holes. Esc cancels.'
    : hover ? `${describeHole(hover.id)}: joined to ${joined.length - 1} other holes, ${['LOW', 'HIGH'][sim.levelOf(hover.id) ?? 2] ?? 'floating'}`
    : HINT.wire[0])
  const selHint = tool !== 'wire' || draft || drag ? ''
    : chosen ? `${NAME[chosen.kind]} selected. Drag it to move it${TWO_LEGS.has(chosen.kind) ? ', or drag a leg to stretch it' : ''}. Delete removes it.`
    : selected ? 'Wire selected. Delete removes it. A colour swatch recolours it.' : ''

  return (
    <main className="work" ref={workRef}>
      <div className="alerts">
      {sim.errors.map((e, i) => <div key={i} className="alert" role="alert">{e.message}</div>)}
      {!running && <div className="alert paused">Paused. Resume to update the LEDs and warnings.</div>}
      {fastest > MAX_HZ && <div className="alert paused">A timer output runs at {Math.round(fastest)} Hz, too fast to see, so time is slowed {Math.round(fastest / MAX_HZ)} times.</div>}
      </div>
      <svg
        ref={svgRef}
        className={`canvas${hover || draft || tool !== 'wire' ? ' live' : ''}${drag ? ' grabbing' : ''}`}
        aria-label="Breadboards"
        style={{ width: `calc(min(100%, 1500px) * ${zoom})` }}
        viewBox={`${-MARGIN} ${-HALF} ${MARGIN + BOARD_W + PITCH} ${H + PITCH}`}
        onClick={onClick}
        onMouseDown={onMouseDown}
        onMouseMove={e => { const p = toSvg(e); setPointer(p); if (drag) dragMove(p, nearest(p)?.id ?? null) }}
        onMouseLeave={() => setPointer(null)}
      >
        {circuit.boards.map((b, i) => <Breadboard key={b} id={b} index={i} />)}
        {shown.map(p => (
          <PartView
            key={p.id} part={p} pos={pos} sim={sim} active={!!inputs[p.id]} selected={selected === p.id}
            slot={supplies.indexOf(p)} onToggle={() => toggleSwitch(p.id)} onPress={d => press(p.id, d)}
          />
        ))}
        {circuit.wires.map(w => {
          const a = pos.get(w.from)
          const b = pos.get(w.to)
          if (!a || !b) return null
          const pts = path(a, w.bends, b)
          return (
            <g key={w.id} data-item={w.id} style={{ pointerEvents: draft ? 'none' : 'auto' }}>
              {selected === w.id && <polyline className="wire-sel" points={pts} />}
              <polyline className="hit-wire" points={pts} />
              <polyline className="wire-edge" points={pts} />
              <polyline className="wire" points={pts} stroke={w.color} />
              <circle className="wire-end" cx={a.x} cy={a.y} r={4} fill={w.color} />
              <circle className="wire-end" cx={b.x} cy={b.y} r={4} fill={w.color} />
            </g>
          )
        })}
        <Labels parts={shown} pos={pos} />
        {joined.map(h => <circle key={h.id} className="net" cx={h.x} cy={h.y} r={4.4} />)}
        {sim.errors.flatMap(e => e.holes).map(id => {
          const h = pos.get(id)
          return h && <circle key={id} className="net err" cx={h.x} cy={h.y} r={4.4} />
        })}
        {preview && from && (
          <g className="draft">
            <polyline className={draft ? 'wire' : 'pending'} points={preview} stroke={draft ? color : undefined} opacity={0.75} />
            <circle cx={from.x} cy={from.y} r={4} fill={draft ? color : 'var(--accent)'} />
          </g>
        )}
      </svg>
      <div className="status" role="status">
        {status}
        {selHint && <span className="status-sub">{selHint}</span>}
      </div>
    </main>
  )
}
