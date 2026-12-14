import { useRef, type KeyboardEvent } from 'react'

/** A confirmation box built into the page (the browser's own confirm pop-up is blocked in some places, and answers "no"). */
export function ConfirmReset({ onConfirm, onCancel }: { onConfirm(): void; onCancel(): void }) {
  const keep = useRef<HTMLButtonElement>(null)
  const reset = useRef<HTMLButtonElement>(null)
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onCancel() }
    else if (e.key === 'Tab') { // two buttons: keep the focus inside the box
      e.preventDefault()
      const other = document.activeElement === keep.current ? reset : keep
      other.current?.focus()
    }
  }
  return (
    <div className="scrim" onClick={e => { if (e.target === e.currentTarget) onCancel() }} onKeyDown={onKeyDown}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-body">
        <h2 id="reset-title">Start again from scratch?</h2>
        <p id="reset-body">
          This clears the whole circuit, the undo history and the copy saved in this browser, and puts every setting back
          to how it was at the start. It cannot be undone. Use File, then Export file, first if you want to keep a copy.
        </p>
        <div className="row">
          <button ref={keep} autoFocus onClick={onCancel}>Keep my circuit</button>
          <button ref={reset} className="danger-solid" onClick={onConfirm}>Yes, reset everything</button>
        </div>
      </div>
    </div>
  )
}
