import { describe, expect, it } from 'vitest'
import { BOARD_GAP, BOARD_H, PITCH, railId, terminalId as t } from './breadboard'
import { addBoard, addPart, emptyCircuit, type Circuit } from './circuit'
import { movePin, slidePins } from './move'
import { buttonPins, dipPins } from './parts'

const resistor = (c: Circuit, a: string, b: string) => addPart(c, 'resistor', [a, b], { ohms: 220 })
const last = (c: Circuit) => c.parts[c.parts.length - 1].id

describe('sliding a part', () => {
  it('moves every leg by the same amount', () => {
    const c = resistor(emptyCircuit(), t('b1', 5, 'a'), t('b1', 9, 'a'))
    expect(slidePins(c, last(c), 3 * PITCH, PITCH)).toEqual([t('b1', 8, 'b'), t('b1', 12, 'b')])
  })

  it('may land on its own old holes', () => {
    const c = resistor(emptyCircuit(), t('b1', 5, 'a'), t('b1', 6, 'a'))
    expect(slidePins(c, last(c), PITCH, 0)).toEqual([t('b1', 6, 'a'), t('b1', 7, 'a')])
  })

  it('refuses to leave the board or land on another part', () => {
    let c = resistor(emptyCircuit(), t('b1', 5, 'a'), t('b1', 9, 'a'))
    const id = last(c)
    expect(slidePins(c, id, -10 * PITCH, 0)).toBeNull() // past column 1
    expect(slidePins(c, id, 0, -4 * PITCH)).toBeNull() // above the top rails
    c = resistor(c, t('b1', 14, 'a'), t('b1', 16, 'a'))
    expect(slidePins(c, id, 5 * PITCH, 0)).toBeNull() // column 14 is taken
  })

  it('slides a chip along its row but not off the gap, and a button the same way', () => {
    let c = addPart(emptyCircuit(), 'ic', dipPins(t('b1', 10, 'a'), 14)!, { chip: 'x' })
    const chip = last(c)
    expect(slidePins(c, chip, 2 * PITCH, 0)![0]).toBe(t('b1', 12, 'f'))
    expect(slidePins(c, chip, 0, PITCH)).toBeNull()
    c = addPart(c, 'button', buttonPins(t('b1', 30, 'c'))!)
    expect(slidePins(c, last(c), -PITCH, 0)![0]).toBe(t('b1', 29, 'e'))
  })

  it('can move a part from one board to the next', () => {
    let c = addBoard(emptyCircuit())
    c = resistor(c, t('b1', 5, 'a'), t('b1', 9, 'a'))
    expect(slidePins(c, last(c), 0, BOARD_H + BOARD_GAP)).toEqual([t('b2', 5, 'a'), t('b2', 9, 'a')])
  })
})

describe('moving one leg', () => {
  it('changes only that leg, and it may go to a power rail', () => {
    const c = resistor(emptyCircuit(), t('b1', 5, 'a'), t('b1', 9, 'a'))
    expect(movePin(c, last(c), 1, t('b1', 20, 'c'))).toEqual([t('b1', 5, 'a'), t('b1', 20, 'c')])
    expect(movePin(c, last(c), 0, railId('b1', 0, 3))).toEqual([railId('b1', 0, 3), t('b1', 9, 'a')])
  })

  it('refuses a hole that is taken, including by its own other leg', () => {
    let c = resistor(emptyCircuit(), t('b1', 5, 'a'), t('b1', 9, 'a'))
    const id = last(c)
    c = resistor(c, t('b1', 20, 'c'), t('b1', 22, 'c'))
    expect(movePin(c, id, 1, t('b1', 20, 'c'))).toBeNull()
    expect(movePin(c, id, 1, t('b1', 5, 'a'))).toBeNull()
  })
})
