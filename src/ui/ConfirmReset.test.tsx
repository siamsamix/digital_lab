import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConfirmReset } from './ConfirmReset'

describe('the reset confirmation', () => {
  it('says what will be lost, and offers a safe way out as well as the reset', () => {
    const html = renderToString(<ConfirmReset onConfirm={() => {}} onCancel={() => {}} />)
    expect(html).toContain('role="alertdialog"')
    expect(html).toContain('Start again from scratch?')
    expect(html).toContain('It cannot be undone')
    expect(html).toContain('Keep my circuit')
    expect(html).toContain('Yes, reset everything')
  })
})
