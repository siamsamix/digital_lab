// Finds every chip file in this folder (7400.ts, 7402.ts, ...), so adding a chip means adding its file and test only.
// Each chip file exports exactly one AnyChip.
import type { AnyChip } from './types'

const files = import.meta.glob<Record<string, AnyChip>>(['./[0-9]*.ts', '!./*.test.ts'], { eager: true })

export const CHIPS: AnyChip[] = Object.values(files)
  .flatMap(m => Object.values(m))
  .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))

const byId = new Map(CHIPS.map(c => [c.id, c]))
export const getChip = (id: string): AnyChip | undefined => byId.get(id)
