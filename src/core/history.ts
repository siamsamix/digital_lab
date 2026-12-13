// Undo support: keeps earlier versions of any value. Pure TypeScript.
export interface History<T> { past: T[]; present: T }

export const newHistory = <T>(present: T): History<T> => ({ past: [], present })

export const commit = <T>(h: History<T>, next: T): History<T> =>
  next === h.present ? h : { past: [...h.past, h.present].slice(-200), present: next }

export const undo = <T>(h: History<T>): History<T> =>
  h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1] } : h
