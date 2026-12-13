import { NOR, gateChip } from './helpers'
// The 7402 has its own pinout: the output comes first in each gate.
export const chip7402 = gateChip(
  '7402', 'Quad 2-input NOR',
  ['1Y', '1A', '1B', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4A', '4B', '4Y', 'VCC'],
  [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]],
  NOR,
)
