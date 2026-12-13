// Helpers for parts: resistor values and where a push button's legs go. Pure TypeScript.
import { COLS, terminalId, type HoleId } from './breadboard'

export const QUICK_OHMS = [220, 330, 1000, 10000]

/** Reads "220", "4.7k" or "1M" (a trailing Ω is fine). Returns ohms, or null if it is not a positive value. */
export function parseOhms(text: string): number | null {
  const m = /^\s*(\d*\.?\d+)\s*([kKM]?)\s*(?:Ω|[oO]hms?)?\s*$/.exec(text)
  if (!m) return null
  const v = Math.round(parseFloat(m[1]) * (m[2] === 'M' ? 1e6 : m[2] ? 1e3 : 1) * 1e6) / 1e6
  return v > 0 ? v : null
}

export function formatOhms(v: number): string {
  const f = (x: number, unit: string) => `${+x.toFixed(3)} ${unit}Ω`
  return v >= 1e6 ? f(v / 1e6, 'M') : v >= 1e3 ? f(v / 1e3, 'k') : f(v, '')
}

/** A push button straddles the centre gap. Legs: columns c and c+2, rows e then f. Null if it does not fit. */
export function buttonPins(hole: HoleId): HoleId[] | null {
  const m = /^(.+):(\d+)[a-j]$/.exec(hole)
  if (!m || +m[2] + 2 > COLS) return null
  const c = +m[2]
  return [terminalId(m[1], c, 'e'), terminalId(m[1], c + 2, 'e'), terminalId(m[1], c, 'f'), terminalId(m[1], c + 2, 'f')]
}

/** A DIP chip straddles the centre gap. Pin 1 goes in this hole's column on row f, pins count along row f, then back along row e. */
export function dipPins(hole: HoleId, count: number): HoleId[] | null {
  const m = /^(.+):(\d+)[a-j]$/.exec(hole)
  if (!m) return null
  const col = +m[2]
  const half = count / 2
  if (col + half - 1 > COLS) return null
  return Array.from({ length: count }, (_, i) =>
    i < half ? terminalId(m[1], col + i, 'f') : terminalId(m[1], col + count - 1 - i, 'e'))
}

export const QUICK_FARADS = [10e-9, 100e-9, 1e-6, 10e-6, 100e-6]

/** Reads "100n", "10u", "4.7 µF" or "470p". A plain number means microfarads. Returns farads, or null. */
export function parseFarads(text: string): number | null {
  const m = /^\s*(\d*\.?\d+)\s*([pnuµμm]?)\s*(?:F|farads?)?\s*$/i.exec(text)
  if (!m) return null
  const unit: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, μ: 1e-6, m: 1e-3 }
  const v = Math.round(parseFloat(m[1]) * (unit[m[2].toLowerCase()] ?? 1e-6) * 1e15) / 1e15
  return v > 0 ? v : null
}

export function formatFarads(f: number): string {
  const g = (x: number, u: string) => `${+x.toFixed(3)} ${u}F`
  return f >= 1e-3 ? g(f * 1e3, 'm') : f >= 1e-6 ? g(f * 1e6, 'µ') : f >= 1e-9 ? g(f * 1e9, 'n') : g(f * 1e12, 'p')
}
