import { describe, it } from 'vitest'
import { chip7404 as chip } from './7404'
import { expectDatasheet, expectTruthTable } from './testing'

describe('7404 hex inverter', () => {
  it('has the datasheet pinout', () => expectDatasheet(chip, '1A 1Y 2A 2Y 3A 3Y GND 4Y 4A 5Y 5A 6Y 6A VCC', [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]]))
  it('follows the datasheet truth table on every gate', () => expectTruthTable(chip, [[0, 1], [1, 0]]))
})
