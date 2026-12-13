import { NOT, gateChip } from './helpers'
export const chip7404 = gateChip(
  '7404', 'Hex inverter',
  ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND', '4Y', '4A', '5Y', '5A', '6Y', '6A', 'VCC'],
  [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]],
  NOT,
)
