import { describe, expect, it } from 'vitest'
import { COLS, RAILS, RAIL_HOLES, boardHoles, describeHole, isHole, railId, stripKey, terminalId as t } from './breadboard'

describe('breadboard', () => {
  it('has 830 unique holes', () => {
    expect(COLS * 10 + RAILS * RAIL_HOLES).toBe(830)
    const ids = boardHoles('b1').map(h => h.id)
    expect(ids).toHaveLength(830)
    expect(new Set(ids).size).toBe(830)
  })

  it('joins rows a-e of a column, and rows f-j of the same column, but not across the centre gap', () => {
    expect(stripKey(t('b1', 7, 'a'))).toBe(stripKey(t('b1', 7, 'e')))
    expect(stripKey(t('b1', 7, 'f'))).toBe(stripKey(t('b1', 7, 'j')))
    expect(stripKey(t('b1', 7, 'e'))).not.toBe(stripKey(t('b1', 7, 'f')))
  })

  it('does not join neighbouring columns', () => {
    expect(stripKey(t('b1', 7, 'a'))).not.toBe(stripKey(t('b1', 8, 'a')))
  })

  it('makes each power rail one continuous strip, separate from the other rails', () => {
    for (let r = 0; r < RAILS; r++) expect(stripKey(railId('b1', r, 0))).toBe(stripKey(railId('b1', r, 49)))
    expect(stripKey(railId('b1', 0, 3))).not.toBe(stripKey(railId('b1', 1, 3)))
    expect(stripKey(railId('b1', 1, 3))).not.toBe(stripKey(railId('b1', 2, 3)))
  })

  it('keeps different boards separate', () => {
    expect(stripKey(t('b1', 7, 'a'))).not.toBe(stripKey(t('b2', 7, 'a')))
    expect(stripKey(railId('b1', 0, 0))).not.toBe(stripKey(railId('b2', 0, 0)))
  })

  it('places a second board below the first', () => {
    expect(boardHoles('b2', 1)[0].y).toBeGreaterThan(boardHoles('b1', 0).at(-1)!.y)
  })

  it('rejects text that is not a hole id and describes real ones', () => {
    expect(() => stripKey('nonsense')).toThrow()
    expect(describeHole('b2:12c')).toBe('Board 2, column 12, row c')
  })
})

describe('isHole', () => {
  it('accepts holes that exist and rejects the rest', () => {
    const boards = ['b1', 'b2']
    for (const ok of ['b1:1a', 'b2:63j', 'b1:R0.0', 'b2:R3.49']) expect(isHole(ok, boards), ok).toBe(true)
    for (const bad of ['b3:1a', 'b1:0a', 'b1:64a', 'b1:5k', 'b1:R4.0', 'b1:R0.50', 'nonsense', '']) expect(isHole(bad, boards), bad).toBe(false)
  })
})
