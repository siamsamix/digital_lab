// The real-time clock behind the 555, run with fake timers.
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.useRealTimers())

/** Starts from scratch, then builds an astable 555 with R1 = 1 k, R2 = 10 k and C = 10 uF. Pin 3 reads at b1:12i. */
async function astable() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  const { useApp } = await import('./store') // loaded now, so its clock starts on the fake time
  const s = () => useApp.getState()
  const click = (...holes: string[]) => holes.forEach(h => s().place(h))
  s().resetAll()
  s().setTool('supply'); click('b1:R0.0', 'b1:R1.0')
  s().setChip('555'); s().setTool('ic'); click('b1:10c') // pins 1 to 4 in columns 10 to 13 on row f, 5 to 8 back on row e
  s().setTool('wire')
  for (const [a, b] of [['b1:10d', 'b1:R0.1'], ['b1:10g', 'b1:R1.1'], ['b1:13g', 'b1:R0.2'], ['b1:11h', 'b1:12c']]) {
    s().startWire(a); s().finishWire(b) // power, ground, reset to 5 V, and pin 2 joined to pin 6
  }
  s().setOhms(1000); s().setTool('resistor'); click('b1:R0.3', 'b1:11d') // R1: 5 V to pin 7
  s().setOhms(10000); s().setTool('resistor'); click('b1:11c', 'b1:12b') // R2: pin 7 to pins 2 and 6
  s().setFarads(10e-6); s().setTool('capacitor'); click('b1:11i', 'b1:R1.3') // C to ground
  return s
}

describe('the clock behind the 555', () => {
  it('runs the output in real time and freezes while paused', async () => {
    const s = await astable()
    const out = () => s().sim.levelOf('b1:12i') // pin 3
    expect(Object.keys(s().sim.timers)).toHaveLength(1)
    expect(out()).toBe(1)
    vi.advanceTimersByTime(90) // high for 76 ms, then low
    expect(out()).toBe(0)
    vi.advanceTimersByTime(70) // low ends at 145 ms
    expect(out()).toBe(1)

    s().togglePause()
    vi.advanceTimersByTime(1000)
    expect(out()).toBe(1) // frozen
    s().togglePause()
    expect(out()).toBe(1)
    vi.advanceTimersByTime(80) // 76 ms of high, then low again
    expect(out()).toBe(0)
  })

  it('stops the timer when everything is reset', async () => {
    const s = await astable()
    vi.advanceTimersByTime(200)
    expect(s().time).toBeGreaterThan(0) // the clock has been waking the simulation
    s().resetAll()
    expect(Object.keys(s().sim.timers)).toHaveLength(0)
    expect(s().time).toBe(0)
    vi.advanceTimersByTime(2000)
    expect(s().time).toBe(0) // nothing wakes it any more
  })
})
