import { useRef, useState, type ChangeEvent } from 'react'
import { serialize } from '../core/save'
import { ConfirmReset } from './ConfirmReset'
import { Editor } from './Editor'
import { WIRE_COLORS, useApp, type Tool } from './store'
import { Workspace } from './Workspace'
import { zoomBy } from './zoom'

const TOOLS: [Tool, string][] = [
  ['wire', 'Wire'], ['resistor', 'Resistor'], ['led', 'LED'],
  ['button', 'Push button'], ['switch', 'Switch'], ['supply', '5 V supply'], ['ic', 'IC'], ['capacitor', 'Capacitor'],
]

export default function App() {
  const s = useApp()
  const sel = s.history.present.parts.find(p => p.id === s.selected)
  const [fileOpen, setFileOpen] = useState(false)
  const [text, setText] = useState('')
  const [fileMsg, setFileMsg] = useState('')
  const [confirming, setConfirming] = useState(false)
  const resetButton = useRef<HTMLButtonElement>(null)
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
  return (
    <>
      <header className="bar">
        <h1>Digital Lab Simulator</h1>
        <button onClick={s.addBoard}>Add board</button>
        <button onClick={s.undo} disabled={s.history.past.length === 0}>Undo</button>
        <button onClick={s.deleteSelected} disabled={!s.selected}>Delete</button>
        <button onClick={s.togglePause} aria-pressed={!s.running}>{s.running ? 'Pause' : 'Resume'}</button>
        <button onClick={toggleFile} aria-pressed={fileOpen}>File</button>
        <button ref={resetButton} className="danger" onClick={() => setConfirming(true)}>Reset</button>
        <span className="muted">{s.saveNote}</span>
        <span className="zoom" role="group" aria-label="Zoom">
          <button aria-label="Zoom out" title="Zoom out (-)" onClick={() => zoomBy(0.8)}>−</button>
          <button aria-label="Fit to window" title="Fit to window (0)" onClick={() => zoomBy(0)}>{Math.round(s.zoom * 100)}%</button>
          <button aria-label="Zoom in" title="Zoom in (+)" onClick={() => zoomBy(1.25)}>+</button>
        </span>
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
        </div>
        <Editor
          part={sel} tool={s.tool}
          next={{ ohms: s.ohms, farads: s.farads, ledColor: s.ledColor, chip: s.chip }}
          set={{ ohms: s.setOhms, farads: s.setFarads, ledColor: s.setLedColor, chip: s.setChip }}
        />
      </header>
      <Workspace />
      {confirming && (
        <ConfirmReset
          onCancel={() => { setConfirming(false); resetButton.current?.focus() }}
          onConfirm={() => { s.resetAll(); zoomBy(0); setFileOpen(false); setFileMsg(''); setConfirming(false); resetButton.current?.focus() }}
        />
      )}
    </>
  )
}
