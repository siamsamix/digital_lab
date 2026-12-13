import { describe, it } from 'vitest'
import { chip7486 as chip } from './7486'
import { expectDatasheet, expectTruthTable } from './testing'

describe('7486 quad XOR', () => {
  it('has the datasheet pinout', () => expectDatasheet(chip, '1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC', [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]]))
  it('follows the datasheet truth table on every gate', () => expectTruthTable(chip, [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]]))
})
