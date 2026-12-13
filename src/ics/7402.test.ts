import { describe, it } from 'vitest'
import { chip7402 as chip } from './7402'
import { expectDatasheet, expectTruthTable } from './testing'

describe('7402 quad NOR', () => {
  it('has the datasheet pinout', () => expectDatasheet(chip, '1Y 1A 1B 2Y 2A 2B GND 3A 3B 3Y 4A 4B 4Y VCC', [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]]))
  it('follows the datasheet truth table on every gate', () => expectTruthTable(chip, [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 0]]))
})
