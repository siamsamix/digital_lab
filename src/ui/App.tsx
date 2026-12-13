import { useState, type ChangeEvent } from 'react'
import { QUICK_FARADS, QUICK_OHMS, formatFarads, formatOhms, parseFarads, parseOhms } from '../core/parts'
import { serialize } from '../core/save'
import { CHIPS } from '../ics/registry'
import { LED_COLORS, WIRE_COLORS, useApp, type Tool } from './store'
import { Workspace } from './Workspace'

const TOOLS: [Tool, string][] = [
  ['wire', 'Wire'], ['resistor', 'Resistor'], ['led', 'LED'],
  ['button', 'Push button'], ['switch', 'Switch'], ['supply', '5 V supply'], ['ic', 'IC'], ['capacitor', 'Capacitor'],
]

export default function App() {
  const s = useApp()
  const [fileOpen, setFileOpen] = useState(false)
  const [text, setText] = useState('')
  const [fileMsg, setFileMsg] = useState('')
  const toggleFile = () => { setText(serialize(s.history.present, s.inputs)); setFileMsg(''); setFileOpen(o => !o) }
  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([serialize(s.history.present, s.inputs)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'circuit.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setText(serialize(s.history.present, s.inputs))
    setFileMsg('Exported circuit.json. If nothing downloaded, copy the text below instead.')
  }
  const load = (source: string, what: string) => {
    const error = s.loadText(source)
    setFileMsg(error || `Loaded ${what}. Undo brings your old circuit back.`)
  }
  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) load(await file.text(), file.name)
  }
  const commitOhms = (el: HTMLInputElement) => {
    const v = parseOhms(el.value)
    if (v) s.setOhms(v)
    else el.value = formatOhms(s.ohms)
  }
  const commitFarads = (el: HTMLInputElement) => {
    const v = parseFarads(el.value)
    if (v) s.setFarads(v)
    else el.value = formatFarads(s.farads)
  }
  return (
    <>
      <header className="bar">
        <h1>Digital Lab Simulator</h1>
        <button onClick={s.addBoard}>Add board</button>
        <button onClick={s.undo} disabled={s.history.past.length === 0}>Undo</button>
        <button onClick={s.deleteSelected} disabled={!s.selected}>Delete</button>
        <button onClick={s.togglePause} aria-pressed={!s.running}>{s.running ? 'Pause' : 'Resume'}</button>
        <button onClick={toggleFile} aria-pressed={fileOpen}>File</button>
        <span className="muted">{s.saveNote}</span>
        <span className="swatches" role="group" aria-label="Wire colour">
          {WIRE_COLORS.map(c => (
            <button
              key={c.name} className="swatch" title={c.name} aria-label={c.name}
              aria-pressed={s.color === c.hex} style={{ background: c.hex }} onClick={() => s.setColor(c.hex)}
            />
          ))}
        </span>
        {fileOpen && (
          <div className="filebar">
            <button onClick={exportFile}>Export file</button>
            <label className="btn">Import file<input type="file" accept=".json,application/json" hidden onChange={importFile} /></label>
            <button onClick={s.newCircuit}>New circuit</button>
            <span className="muted">{fileMsg}</span>
            <textarea aria-label="Circuit as text" value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
            <button onClick={() => load(text, 'the text')}>Load this text</button>
          </div>
        )}
        <div className="tools">
          {TOOLS.map(([t, label]) => (
            <button key={t} aria-pressed={s.tool === t} onClick={() => s.setTool(t)}>{label}</button>
          ))}
          <span className="sep" />
          {QUICK_OHMS.map(v => (
            <button key={v} aria-pressed={s.ohms === v} onClick={() => s.setOhms(v)}>{formatOhms(v)}</button>
          ))}
          <input
            key={s.ohms} className="ohms" aria-label="Resistor value" defaultValue={formatOhms(s.ohms)}
            onBlur={e => commitOhms(e.currentTarget)} onKeyDown={e => e.key === 'Enter' && commitOhms(e.currentTarget)}
          />
          <input
            key={s.farads} className="ohms" list="cap-values" aria-label="Capacitor value" defaultValue={formatFarads(s.farads)}
            onBlur={e => commitFarads(e.currentTarget)} onKeyDown={e => e.key === 'Enter' && commitFarads(e.currentTarget)}
          />
          <datalist id="cap-values">{QUICK_FARADS.map(v => <option key={v} value={formatFarads(v)} />)}</datalist>
          <select aria-label="LED colour" value={s.ledColor} onChange={e => s.setLedColor(e.target.value)}>
            {LED_COLORS.map(c => <option key={c.hex} value={c.hex}>{c.name} LED</option>)}
          </select>
          <select aria-label="Chip" value={s.chip} onChange={e => s.setChip(e.target.value)}>
            {CHIPS.map(c => <option key={c.id} value={c.id}>{c.id} {c.name}</option>)}
          </select>
        </div>
      </header>
      <Workspace />
    </>
  )
}
