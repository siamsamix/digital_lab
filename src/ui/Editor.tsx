import type { Part } from '../core/circuit'
import { QUICK_FARADS, QUICK_OHMS, formatFarads, formatOhms, parseFarads, parseOhms } from '../core/parts'
import { CHIPS } from '../ics/registry'
import { LED_COLORS, type Tool } from './store'

export const NAME: Record<string, string> = { resistor: 'Resistor', capacitor: 'Capacitor', led: 'LED', switch: 'Switch', button: 'Push button', supply: '5 V supply', ic: 'Chip' }
const HELP: Record<string, string> = { switch: 'Click its lever to flip it.', button: 'Hold its red cap to press it.', supply: 'Drag the end of a lead to move that lead.' }
const HAS_VALUE = ['resistor', 'capacitor', 'led', 'ic']

export interface EditorProps {
  part?: Part // the selected part: its value is shown here, and changed here
  tool: Tool // with nothing selected, the armed tool: the value is for the next part placed
  next: { ohms: number; farads: number; ledColor: string; chip: string }
  set: { ohms(v: number): void; farads(v: number): void; ledColor(hex: string): void; chip(id: string): void }
}

/**
 * The value of the selected part, or of the next part to place. The bar is always drawn, at the same height,
 * so that selecting a part never moves the board under the pointer.
 */
export function Editor({ part, tool, next, set }: EditorProps) {
  const kind = part ? part.kind : tool === 'wire' ? null : tool
  if (!kind || (!part && !HAS_VALUE.includes(kind)))
    return <div className="editor"><span className="muted">Click a part to change its value, or pick a part tool to set the value of the next one.</span></div>
  const ohms = part?.kind === 'resistor' ? part.ohms ?? next.ohms : next.ohms
  const farads = part?.kind === 'capacitor' ? part.farads ?? next.farads : next.farads
  const ledColor = part?.kind === 'led' ? part.color ?? next.ledColor : next.ledColor
  const chip = part?.kind === 'ic' ? part.chip ?? next.chip : next.chip
  const commit = (el: HTMLInputElement, parse: (t: string) => number | null, shown: string, apply: (v: number) => void) => {
    const v = parse(el.value)
    if (v) apply(v)
    else el.value = shown
  }
  return (
    <div className={part ? 'editor sel' : 'editor'}>
      <strong>{`${part ? 'Selected' : 'Next'} ${NAME[kind].toLowerCase()}`}</strong>
      {kind === 'resistor' && (
        <>
          {QUICK_OHMS.map(v => (
            <button key={v} aria-pressed={ohms === v} onClick={() => set.ohms(v)}>{formatOhms(v)}</button>
          ))}
          <input
            key={ohms} className="ohms" aria-label="Resistor value" defaultValue={formatOhms(ohms)}
            onBlur={e => commit(e.currentTarget, parseOhms, formatOhms(ohms), set.ohms)}
            onKeyDown={e => e.key === 'Enter' && commit(e.currentTarget, parseOhms, formatOhms(ohms), set.ohms)}
          />
        </>
      )}
      {kind === 'capacitor' && (
        <>
          <input
            key={farads} className="ohms" list="cap-values" aria-label="Capacitor value" defaultValue={formatFarads(farads)}
            onBlur={e => commit(e.currentTarget, parseFarads, formatFarads(farads), set.farads)}
            onKeyDown={e => e.key === 'Enter' && commit(e.currentTarget, parseFarads, formatFarads(farads), set.farads)}
          />
          <datalist id="cap-values">{QUICK_FARADS.map(v => <option key={v} value={formatFarads(v)} />)}</datalist>
        </>
      )}
      {kind === 'led' && (
        <select aria-label="LED colour" value={ledColor} onChange={e => set.ledColor(e.target.value)}>
          {LED_COLORS.map(c => <option key={c.hex} value={c.hex}>{`${c.name} LED`}</option>)}
        </select>
      )}
      {kind === 'ic' && (
        <select aria-label="Chip" value={chip} onChange={e => set.chip(e.target.value)}>
          {CHIPS.filter(c => !part || c.pins === part.pins.length).map(c => <option key={c.id} value={c.id}>{`${c.id} ${c.name}`}</option>)}
        </select>
      )}
      {part && HELP[kind] && <span className="muted">{HELP[kind]}</span>}
    </div>
  )
}
