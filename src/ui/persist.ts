// The circuit kept in this browser. Browser storage can be missing or blocked, so every use is guarded.
import { parseSave, type Loaded } from '../core/save'

const KEY = 'digital-lab-simulator.circuit'

/** The circuit saved in this browser. `note` says why a saved circuit could not be used, if there was one. */
export function loadSaved(): { loaded: Loaded | null; note: string } {
  try {
    const text = localStorage.getItem(KEY)
    if (!text) return { loaded: null, note: '' }
    const r = parseSave(text)
    if ('error' in r) return { loaded: null, note: `The circuit saved in this browser could not be read (${r.error}) so a blank board was started.` }
    return { loaded: r, note: '' }
  } catch {
    return { loaded: null, note: '' }
  }
}

/** Forgets the circuit kept in this browser. */
export function clearSaved(): void {
  try { localStorage.removeItem(KEY) } catch { /* nothing was kept, or storage is blocked */ }
}

/** True if the browser accepted the text. */
export function saveNow(text: string): boolean {
  try { localStorage.setItem(KEY, text); return true } catch { return false }
}
