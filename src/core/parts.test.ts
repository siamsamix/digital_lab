import { describe, expect, it } from 'vitest'
import { buttonPins, dipPins, formatFarads, formatOhms, parseFarads, parseOhms } from './parts'

describe('resistor values', () => {
  it('reads plain, k and M values', () => {
    expect(parseOhms('220')).toBe(220)
    expect(parseOhms('4.7k')).toBe(4700)
    expect(parseOhms('1 MΩ')).toBe(1e6)
    expect(parseOhms('10K ohm')).toBe(10000)
    expect(parseOhms('.5k')).toBe(500)
  })
  it('rejects anything that is not a positive number', () => {
    for (const bad of ['', 'abc', '0', '-5', '4.', '1kk']) expect(parseOhms(bad)).toBeNull()
  })
  it('writes values the way the bench labels them', () => {
    expect(formatOhms(220)).toBe('220 Ω')
    expect(formatOhms(1000)).toBe('1 kΩ')
    expect(formatOhms(4700)).toBe('4.7 kΩ')
    expect(formatOhms(2.2e6)).toBe('2.2 MΩ')
  })
})

describe('push button legs', () => {
  it('straddle the centre gap, two columns apart', () => {
    expect(buttonPins('b1:10c')).toEqual(['b1:10e', 'b1:12e', 'b1:10f', 'b1:12f'])
  })
  it('need room on the board and a terminal hole', () => {
    expect(buttonPins('b1:61a')).not.toBeNull()
    expect(buttonPins('b1:62a')).toBeNull()
    expect(buttonPins('b1:R0.3')).toBeNull()
  })
})

describe('chip legs', () => {
  it('put pin 1 at the clicked column and count round the chip', () => {
    const pins = dipPins('b1:5c', 14)!
    expect(pins).toHaveLength(14)
    expect([pins[0], pins[6], pins[7], pins[13]]).toEqual(['b1:5f', 'b1:11f', 'b1:11e', 'b1:5e'])
  })
  it('need room on the board', () => {
    expect(dipPins('b1:57a', 14)).not.toBeNull()
    expect(dipPins('b1:58a', 14)).toBeNull()
    expect(dipPins('b1:R0.3', 14)).toBeNull()
  })
})

describe('capacitor values', () => {
  it('reads p, n, u and m values, and plain numbers as microfarads', () => {
    expect(parseFarads('100n')).toBe(100e-9)
    expect(parseFarads('10u')).toBe(10e-6)
    expect(parseFarads('4.7 µF')).toBe(4.7e-6)
    expect(parseFarads('470pF')).toBe(470e-12)
    expect(parseFarads('10')).toBe(10e-6)
  })
  it('rejects anything that is not a positive number', () => {
    for (const bad of ['', 'abc', '0', '-5', '1 x']) expect(parseFarads(bad)).toBeNull()
  })
  it('writes values the way the bench labels them', () => {
    expect(formatFarads(10e-6)).toBe('10 µF')
    expect(formatFarads(100e-9)).toBe('100 nF')
    expect(formatFarads(1e-6)).toBe('1 µF')
    expect(formatFarads(470e-12)).toBe('470 pF')
  })
})
