import { create } from 'zustand'
import { PITCH, type HoleId } from '../core/breadboard'
import {
  addBoard, addPart, addWire, emptyCircuit, occupiedHoles, recolorWire, removeItem, updatePart,
  type Circuit, type Inputs, type Part, type PartKind, type Point,
} from '../core/circuit'
import { commit, newHistory, undo, type History } from '../core/history'
import { movePin, slidePins } from '../core/move'
import { buttonPins, dipPins } from '../core/parts'
import { simulate, type Sim } from '../core/simulate'
import { parseSave, serialize } from '../core/save'
import { CHIPS, getChip } from '../ics/registry'
import { clearSaved, loadSaved, saveNow } from './persist'
import { MAX_ZOOM, MIN_ZOOM } from './zoom'

export const WIRE_COLORS = [
  { name: 'Red', hex: '#d64545' },
  { name: 'Black', hex: '#2b2d31' },
  { name: 'Blue', hex: '#3b6fd4' },
  { name: 'Green', hex: '#2e9e5b' },
  { name: 'Yellow', hex: '#e8c230' },
  { name: 'Orange', hex: '#ee8a2b' },
  { name: 'White', hex: '#f1efe8' },
  { name: 'Purple', hex: '#8e5bc4' },
]
export const LED_COLORS = [
  { name: 'Red', hex: '#ff4d4d' },
  { name: 'Green', hex: '#38d66b' },
  { name: 'Yellow', hex: '#ffd23f' },
  { name: 'Blue', hex: '#4da3ff' },
]

export type Tool = 'wire' | PartKind

interface State {
  history: History<Circuit> // present = the circuit on screen
  inputs: Inputs // switches closed, buttons pressed
  sim: Sim // last simulation result (frozen while paused)
  running: boolean
  zoom: number // 1 fits the window
  time: number // set by the clock each time a timer's output changes, so the simulation runs again
  tool: Tool
  pending: HoleId | null // first leg of a part that is waiting for its second
  notice: string
  saveNote: string // how saving is going, or why the saved circuit could not be read
  ohms: number // value for the next resistor
  farads: number // value for the next capacitor
  ledColor: string
  chip: string // chip for the IC tool
  color: string // colour for the next wire
  selected: string | null // selected wire or part
  draft: { from: HoleId; bends: Point[] } | null // wire being drawn
  drag: { id: string; pin: number | null; start: Point; pins: HoleId[] } | null // a part being moved: pin is the leg being dragged, or null for the whole part
  addBoard(): void
  setTool(t: Tool): void
  newCircuit(): void
  resetAll(): void // start again from scratch: no circuit, no undo history, no saved copy, every setting back to its default
  loadText(text: string): string // '' when loaded, otherwise what is wrong with the text
  place(hole: HoleId, keep?: boolean): void
  startWire(from: HoleId): void
  addBend(p: Point): void
  finishWire(to: HoleId): void
  dragStart(id: string, pin: number | null, start: Point): void
  dragMove(p: Point, hole: HoleId | null): void
  dragEnd(): boolean // true if the part ended up somewhere new
  escape(): void
  select(id: string | null): void
  setColor(hex: string): void
  setOhms(v: number): void
  setLedColor(hex: string): void
  setChip(id: string): void
  setFarads(v: number): void
  setZoom(z: number): void
  deleteSelected(): void
  toggleSwitch(id: string): void
  press(id: string, down: boolean): void
  releaseAll(): void
  togglePause(): void
  undo(): void
}

// Forget what a chip remembered, so a part that is swapped for a different chip starts from power-up.
const without = <T>(o: Record<string, T>, id: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== id)) as Record<string, T>
const forget = (sim: Sim, id: string): Sim =>
  ({ ...sim, keep: { out: without(sim.keep.out, id), mem: without(sim.keep.mem, id), t0: without(sim.keep.t0, id) } })

export const useApp = create<State>()((set, get) => {
  const saved = loadSaved()
  const first = saved.loaded?.circuit ?? emptyCircuit()
  const switches = saved.loaded?.switches ?? {}
  const apply = (f: (c: Circuit) => Circuit) =>
    set(s => ({ history: commit(s.history, f(s.history.present)) }))
  // Also change the selected part, if it is of this kind.
  const retune = (kind: PartKind, patch: Partial<Part>) => {
    const { selected, history } = get()
    if (selected && history.present.parts.some(p => p.id === selected && p.kind === kind))
      apply(c => updatePart(c, selected, patch))
  }
  return {
    history: newHistory(first),
    inputs: switches,
    sim: simulate(first, switches, getChip),
    running: true,
    zoom: 1,
    time: 0,
    tool: 'wire',
    pending: null,
    notice: '',
    saveNote: saved.note,
    ohms: 220,
    farads: 10e-6,
    ledColor: LED_COLORS[0].hex,
    chip: CHIPS[0].id,
    color: WIRE_COLORS[0].hex,
    selected: null,
    draft: null,
    drag: null,
    addBoard: () => apply(addBoard),
    newCircuit: () => { set({ inputs: {}, selected: null }); apply(() => emptyCircuit()) }, // undo brings the old circuit back
    resetAll: () => {
      const blank = emptyCircuit()
      set({
        history: newHistory(blank), inputs: {}, sim: simulate(blank, {}, getChip), running: true, time: 0, zoom: 1,
        tool: 'wire', pending: null, notice: '', saveNote: 'Reset: started from scratch', selected: null, draft: null, drag: null,
        ohms: 220, farads: 10e-6, ledColor: LED_COLORS[0].hex, chip: CHIPS[0].id, color: WIRE_COLORS[0].hex,
      })
      forgetEverything()
    },
    loadText: text => {
      const r = parseSave(text)
      if ('error' in r) return r.error
      set(s => ({
        history: commit(s.history, r.circuit), inputs: r.switches, sim: simulate(r.circuit, r.switches, getChip),
        selected: null, draft: null, pending: null, drag: null, tool: 'wire', notice: '',
      }))
      return ''
    },
    setTool: tool => set({ tool, pending: null, draft: null, notice: '', selected: null }),
    place: (hole, keep = false) => {
      const { tool, pending, history, ohms, farads, ledColor, chip } = get()
      if (tool === 'wire') return
      const size = tool === 'ic' ? (getChip(chip)?.pins ?? 14) : tool === 'button' ? 4 : 2
      const pins = tool === 'ic' ? dipPins(hole, size) : tool === 'button' ? buttonPins(hole) : pending ? [pending, hole] : [hole]
      const used = occupiedHoles(history.present)
      if (!pins || pins.some(p => used.has(p)) || new Set(pins).size < pins.length) {
        set({ notice: 'Those holes are not free for this part.' })
        return
      }
      if (pins.length < size) { set({ pending: hole, notice: '' }); return }
      apply(c => addPart(c, tool, pins, tool === 'resistor' ? { ohms } : tool === 'capacitor' ? { farads } : tool === 'led' ? { color: ledColor } : tool === 'ic' ? { chip } : {}))
      set({ pending: null, notice: '', tool: keep ? tool : 'wire' }) // one part at a time, unless Shift is held
    },
    startWire: from => set({ draft: { from, bends: [] }, selected: null }),
    addBend: p => set(s => (s.draft ? { draft: { ...s.draft, bends: [...s.draft.bends, p] } } : s)),
    finishWire: to => {
      const { draft, color } = get()
      if (!draft) return
      if (to !== draft.from) apply(c => addWire(c, draft.from, to, draft.bends, color))
      set({ draft: null })
    },
    dragStart: (id, pin, start) => {
      const part = get().history.present.parts.find(p => p.id === id)
      if (part) set({ drag: { id, pin, start, pins: part.pins }, selected: id })
    },
    dragMove: (p, hole) => {
      const { drag, history } = get()
      if (!drag) return
      const c = history.present
      const pins = drag.pin === null
        ? slidePins(c, drag.id, Math.round((p.x - drag.start.x) / PITCH) * PITCH, Math.round((p.y - drag.start.y) / PITCH) * PITCH)
        : hole ? movePin(c, drag.id, drag.pin, hole) : null
      if (pins) set({ drag: { ...drag, pins } }) // an impossible spot leaves the part where it was last allowed
    },
    dragEnd: () => {
      const { drag, history } = get()
      set({ drag: null })
      const part = drag && history.present.parts.find(p => p.id === drag.id)
      if (!drag || !part || drag.pins.every((h, i) => h === part.pins[i])) return false
      apply(c => updatePart(c, drag.id, { pins: drag.pins }))
      return true
    },
    escape: () =>
      set(s => (s.drag ? { drag: null } : s.draft || s.pending ? { draft: null, pending: null } : { tool: 'wire', selected: null, notice: '' })),
    select: id => set({ selected: id }),
    setColor: hex => {
      const { selected } = get()
      set({ color: hex })
      if (selected) apply(c => recolorWire(c, selected, hex))
    },
    setOhms: v => { set({ ohms: v }); retune('resistor', { ohms: v }) },
    setLedColor: hex => { set({ ledColor: hex }); retune('led', { color: hex }) },
    setChip: id => {
      const { selected, history, sim } = get()
      const part = history.present.parts.find(p => p.id === selected && p.kind === 'ic')
      if (!part) { set({ chip: id }); return }
      if (getChip(id)?.pins !== part.pins.length) return // a different package would not fit these holes
      set({ chip: id, sim: forget(sim, part.id) })
      apply(c => updatePart(c, part.id, { chip: id }))
    },
    setZoom: z => set({ zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) }),
    setFarads: v => { set({ farads: v }); retune('capacitor', { farads: v }) },
    deleteSelected: () => {
      const { selected } = get()
      if (!selected) return
      apply(c => removeItem(c, selected))
      set({ selected: null })
    },
    toggleSwitch: id => set(s => ({ inputs: { ...s.inputs, [id]: !s.inputs[id] } })),
    // One clean change when the button goes down and one when it comes up: no bounce.
    press: (id, down) => set(s => (!!s.inputs[id] === down ? s : { inputs: { ...s.inputs, [id]: down } })),
    releaseAll: () =>
      set(s => {
        const down = s.history.present.parts.filter(p => p.kind === 'button' && s.inputs[p.id])
        if (!down.length) return s
        const inputs = { ...s.inputs }
        for (const p of down) inputs[p.id] = false
        return { inputs }
      }),
    togglePause: () => set(s => ({ running: !s.running })),
    undo: () => set(s => ({ history: undo(s.history), selected: null, draft: null, pending: null, drag: null })),
  }
})

// ---- Time for timers (the 555). The simulation runs in real time and wakes at each output edge. ----
export const MAX_HZ = 15 // an output faster than this is shown slowed down, so its edges can be followed
let anchor = { real: performance.now(), sim: 0, speed: 1 } // simulated seconds at a real moment, and how fast time runs
const simNow = () => anchor.sim + (useApp.getState().running ? ((performance.now() - anchor.real) / 1000) * anchor.speed : 0)
let wake: ReturnType<typeof setTimeout> | undefined

function schedule() {
  clearTimeout(wake)
  const { sim, running } = useApp.getState()
  const timers = Object.values(sim.timers)
  if (!running || !timers.length) return
  const now = simNow()
  const speed = Math.min(1, MAX_HZ / Math.max(...timers.map(t => 1 / (t.high + t.low))))
  anchor = { real: performance.now(), sim: now, speed }
  const next = Math.min(...timers.map(({ high, low, t0 }) => {
    const phase = Math.max(0, now - t0) % (high + low)
    return now + (phase < high ? high - phase : high + low - phase)
  }))
  wake = setTimeout(() => useApp.setState(s => ({ time: Math.max(next, s.time + 1e-9) })), Math.max(0, ((next - now) / speed) * 1000))
}

// Run the simulation again whenever the circuit, a switch, a button or the clock changes, unless paused.
useApp.subscribe((s, prev) => {
  if (!s.running) { clearTimeout(wake); return }
  if (s.history.present === prev.history.present && s.inputs === prev.inputs && s.running === prev.running && s.time === prev.time) return
  if (!prev.running) anchor = { ...anchor, real: performance.now() } // resuming: the time spent paused does not count
  const at = s.time !== prev.time ? s.time + 1e-6 : simNow() // woken for an edge: look just after it
  useApp.setState({ sim: simulate(s.history.present, s.inputs, getChip, s.sim, at) })
  schedule()
})

// ---- Saving. The circuit is kept in this browser a moment after it changes, and again when the page is left. ----
let savedText = serialize(useApp.getState().history.present, useApp.getState().inputs)
let saveTimer: ReturnType<typeof setTimeout> | undefined
function save() {
  const { history, inputs } = useApp.getState()
  const text = serialize(history.present, inputs)
  if (text === savedText) return
  savedText = text
  useApp.setState({ saveNote: saveNow(text) ? 'Saved in this browser' : 'Not saved: this browser blocks storage. Use File, then Export.' })
}
useApp.subscribe((s, prev) => {
  if (s.history.present === prev.history.present && s.inputs === prev.inputs) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 300)
})
if (typeof window !== 'undefined') window.addEventListener('pagehide', save)
schedule() // a circuit that was saved with a running timer starts it again

// After a reset: stop the clock and any save that was waiting, and forget the copy kept in this browser.
function forgetEverything() {
  clearTimeout(wake)
  clearTimeout(saveTimer)
  anchor = { real: performance.now(), sim: 0, speed: 1 }
  savedText = serialize(useApp.getState().history.present, useApp.getState().inputs)
  clearSaved()
}
