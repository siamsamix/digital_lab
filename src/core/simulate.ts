// Simulation of supplies, chips, resistors and LEDs. Pure TypeScript.
// Chips arrive through `chips`, so nothing here knows a chip number.
// A net is HIGH or LOW when a supply or a powered chip output drives it, and is pulled that way by a resistor
// to a driven net. Nothing driving it means floating, which a TTL input reads as HIGH.
import type { AnyChip, Level, Levels, Mem } from '../ics/types'
import { allHoles, type HoleId } from './breadboard'
import { buildNets, type Circuit, type Inputs, type Part } from './circuit'

export type ChipLookup = (id: string) => AnyChip | undefined
export interface SimError { message: string; holes: HoleId[] }
export interface LedState { on: boolean; noResistor: boolean }
/** powered: VCC is on 5 V and GND on ground. floating: input pins that read HIGH only because nothing drives them. */
export interface IcState { powered: boolean; floating: number[]; problem?: string } // problem: what is wrong with a timer's wiring
export interface Sim {
  leds: Record<string, LedState>
  ics: Record<string, IcState>
  errors: SimError[]
  timers: Record<string, { high: number; low: number; t0: number }> // running timers: seconds high, seconds low, start time
  levelOf(hole: HoleId): 0 | 1 | undefined // undefined means floating
  keep: { out: Record<string, Levels>; mem: Record<string, Mem>; t0: Record<string, number> } // chip state, handed to the next run
}

export const MAX_TIME = 500

export function simulate(c: Circuit, inputs: Inputs, chips: ChipLookup = () => undefined, prev?: Sim, time = 0): Sim {
  const net = buildNets(c, inputs)
  const holes = allHoles(c.boards)
  const supplyHi = new Set<string>()
  const supplyLo = new Set<string>()
  for (const p of c.parts) if (p.kind === 'supply') { supplyHi.add(net(p.pins[0])); supplyLo.add(net(p.pins[1])) }

  const pinNet = (p: Part, pin: number) => net(p.pins[pin - 1])
  const ics = c.parts.flatMap(p => { const def = p.kind === 'ic' && p.chip ? chips(p.chip) : undefined; return def ? [{ p, def }] : [] })
  const powered = ics.filter(({ p, def }) => supplyHi.has(pinNet(p, def.vcc)) && supplyLo.has(pinNet(p, def.gnd)))
  const live = powered.flatMap(({ p, def }) => ('evaluate' in def ? [{ p, def }] : [])) // logic chips
  const timerChips = powered.flatMap(({ p, def }) => ('analyze' in def ? [{ p, def }] : []))

  // Timers (chips that run by themselves) work out their timing from the parts wired to them, and their output follows `time`.
  const supply = (n: string): 0 | 1 | undefined => (supplyHi.has(n) ? 1 : supplyLo.has(n) ? 0 : undefined)
  const rlist = c.parts.filter(p => p.kind === 'resistor').map(p => ({ a: net(p.pins[0]), b: net(p.pins[1]), ohms: p.ohms ?? 0 }))
  const clist = c.parts.filter(p => p.kind === 'capacitor').map(p => ({ a: net(p.pins[0]), b: net(p.pins[1]), farads: p.farads ?? 0 }))
  const timers: Sim['timers'] = {}
  const problems: Record<string, string> = {}
  const timerOut: { p: Part; pin: number; level: Level }[] = []
  for (const { p, def } of timerChips) {
    const setup = def.analyze({ net: k => pinNet(p, k), supply, resistors: rlist, capacitors: clist })
    if ('problem' in setup) { problems[p.id] = setup.problem; continue }
    const t0 = prev?.keep.t0[p.id] ?? time
    timers[p.id] = { high: setup.high, low: setup.low, t0 }
    timerOut.push({ p, pin: setup.output, level: Math.max(0, time - t0) % (setup.high + setup.low) < setup.high ? 1 : 0 })
  }

  // Chip outputs and memory survive from one run to the next, so latches and flip-flops keep their state.
  const out: Record<string, Levels> = {}
  const mem: Record<string, Mem> = {}
  for (const { p } of live) { out[p.id] = { ...prev?.keep.out[p.id] }; mem[p.id] = prev?.keep.mem[p.id] ?? {} }

  const resistors = c.parts.filter(p => p.kind === 'resistor').map(p => [net(p.pins[0]), net(p.pins[1])])
  // Pull spreads through resistors, but never on past a net that something already drives.
  const viaResistors = (from: Set<string>, driven: (n: string) => boolean) => {
    const seen = new Set(from)
    const todo = [...from]
    while (todo.length) {
      const n = todo.pop()!
      for (const [a, b] of resistors) {
        const o = a === n ? b : b === n ? a : null
        if (o !== null && !seen.has(o)) { seen.add(o); if (!driven(o)) todo.push(o) }
      }
    }
    return seen
  }
  const resolve = () => {
    const hi = new Set(supplyHi)
    const lo = new Set(supplyLo)
    const drivers = new Map<string, Level[]>() // chip outputs on each net
    for (const { p, def } of live)
      for (const pin of def.outputs) {
        const v = out[p.id][pin]
        if (v === undefined) continue
        const n = pinNet(p, pin)
        if (v) hi.add(n); else lo.add(n)
        drivers.set(n, [...(drivers.get(n) ?? []), v])
      }
    for (const { p, pin, level: v } of timerOut) {
      const n = pinNet(p, pin)
      if (v) hi.add(n); else lo.add(n)
      drivers.set(n, [...(drivers.get(n) ?? []), v])
    }
    const driven = (n: string) => hi.has(n) || lo.has(n)
    const pullHi = viaResistors(hi, driven)
    const pullLo = viaResistors(lo, driven)
    const level = (n: string): 0 | 1 | undefined =>
      hi.has(n) || lo.has(n) ? (hi.has(n) && (!lo.has(n) || supplyHi.has(n)) ? 1 : 0)
        : pullHi.has(n) !== pullLo.has(n) ? (pullHi.has(n) ? 1 : 0) : undefined
    return { hi, lo, drivers, level }
  }

  // A chip that has just been powered gets defined outputs at once, and clock edges seen while it settles do not count.
  // Without this, a chip clocked by another chip would see a false edge as that chip's outputs first appear.
  const fresh = live.filter(({ p }) => !prev?.keep.out[p.id])
  for (const { p } of fresh) mem[p.id].powerUp = true
  for (let pass = 0; pass < 20 && fresh.length; pass++) {
    const r = resolve()
    const next = fresh.map(({ p, def }) => {
      const inp: Levels = {}
      for (const pin of def.inputs) inp[pin] = r.level(pinNet(p, pin)) ?? 1
      return def.evaluate(inp, mem[p.id])
    })
    let changed = false
    fresh.forEach(({ p, def }, i) => {
      for (const pin of def.outputs) if (out[p.id][pin] !== next[i][pin]) { out[p.id][pin] = next[i][pin]; changed = true }
    })
    if (!changed) break
  }
  for (const { p } of fresh) delete mem[p.id].powerUp

  // Event loop. Each output change arrives after a delay that differs a little from gate to gate, as on real chips,
  // and a change that is overruled before it arrives is dropped. That skew lets a symmetric latch settle.
  const pending = new Map<string, { id: string; pin: number; at: number; v: Level }>()
  for (let t = 1; t <= MAX_TIME; t++) {
    for (const [k, e] of pending) if (e.at <= t) { out[e.id][e.pin] = e.v; pending.delete(k) }
    const r = resolve()
    live.forEach(({ p, def }, i) => {
      const inp: Levels = {}
      for (const pin of def.inputs) inp[pin] = r.level(pinNet(p, pin)) ?? 1
      const want = def.evaluate(inp, mem[p.id])
      for (const pin of def.outputs) {
        const k = `${p.id}:${pin}`
        const due = pending.get(k)
        if (due ? due.v === want[pin] : out[p.id][pin] === want[pin]) continue
        pending.delete(k)
        if (out[p.id][pin] !== want[pin]) pending.set(k, { id: p.id, pin, at: t + 1 + ((i * 7 + pin * 5) % 4), v: want[pin] })
      }
    })
    if (!pending.size) break
  }
  const r = resolve()

  // How many pins and wire ends touch each net: an output is "used" when something else is on its net.
  const used = new Map<string, number>()
  const touch = (h: HoleId) => used.set(net(h), (used.get(net(h)) ?? 0) + 1)
  for (const w of c.wires) { touch(w.from); touch(w.to) }
  for (const p of c.parts) for (const h of p.pins) touch(h)

  const icStates: Record<string, IcState> = {}
  for (const { p, def } of ics) {
    const on = powered.some(x => x.p === p)
    const floating: number[] = []
    if (on && 'evaluate' in def)
      for (const g of def.gates ?? [{ in: def.inputs, out: def.outputs }])
        if (g.out.some(pin => (used.get(pinNet(p, pin)) ?? 0) > 1))
          for (const pin of g.in) if (r.level(pinNet(p, pin)) === undefined) floating.push(pin)
    icStates[p.id] = { powered: on, floating, problem: problems[p.id] }
  }

  const errors: SimError[] = []
  const fail = (n: string, message: string) =>
    errors.push({ message, holes: holes.filter(h => net(h.id) === n).map(h => h.id) })
  for (const n of supplyHi) if (supplyLo.has(n)) fail(n, '5 V and ground are connected together')
  for (const [n, d] of r.drivers) {
    if (supplyHi.has(n) && supplyLo.has(n)) continue
    if (d.length > 1) fail(n, 'Two outputs are connected together')
    else if ((supplyHi.has(n) && d[0] === 0) || (supplyLo.has(n) && d[0] === 1)) fail(n, 'An output is shorted to 5 V or ground')
  }
  for (const { p, def } of timerChips) if (problems[p.id]) errors.push({ message: `${def.id}: ${problems[p.id]}`, holes: [] })
  if (pending.size) errors.push({ message: 'This circuit never settles: something oscillates. The simulation was stopped.', holes: [] })

  // LEDs. [from net, to net, is a resistor]: a resistor conducts both ways, an LED only from anode to cathode.
  const edges: [string, string, boolean][] = []
  for (const p of c.parts) {
    if (p.kind === 'resistor') edges.push([net(p.pins[0]), net(p.pins[1]), true])
    if (p.kind === 'led') edges.push([net(p.pins[0]), net(p.pins[1]), false])
  }
  // Nets reachable from `start`, going with the current (or against it when `back`), with or without resistors.
  const reach = (start: Set<string>, withResistors: boolean, back: boolean) => {
    const seen = new Set(start)
    const todo = [...start]
    while (todo.length) {
      const n = todo.pop()!
      for (const [a, b, isR] of edges) {
        if (isR && !withResistors) continue
        const [from, to] = back ? [b, a] : [a, b]
        const next = from === n ? to : isR && to === n ? from : null
        if (next !== null && !seen.has(next)) { seen.add(next); if (!r.hi.has(next) && !r.lo.has(next)) todo.push(next) }
      }
    }
    return seen
  }
  const fed = reach(r.hi, true, false)
  const sunk = reach(r.lo, true, true)
  const fedBare = reach(r.hi, false, false)
  const sunkBare = reach(r.lo, false, true)
  const leds: Record<string, LedState> = {}
  for (const p of c.parts) {
    if (p.kind !== 'led') continue
    const anode = net(p.pins[0])
    const cathode = net(p.pins[1])
    const on = fed.has(anode) && sunk.has(cathode)
    leds[p.id] = { on, noResistor: on && fedBare.has(anode) && sunkBare.has(cathode) }
  }

  const t0 = Object.fromEntries(Object.entries(timers).map(([id, x]) => [id, x.t0]))
  return { leds, ics: icStates, errors, timers, levelOf: h => r.level(net(h)), keep: { out, mem, t0 } }
}
