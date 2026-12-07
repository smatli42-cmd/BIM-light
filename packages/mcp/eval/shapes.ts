// Stopy schodišť zkušebních zadání (vyčleněno z cases.ts, základ 33). Haly z ukázek schodiste-ai-hala
// (líce 0 – 2600, 0 – 5200) a schodiste-ai-hala-l (0 – 3600 v obou směrech).
import { flight, landing } from './kit.ts';

/** Z1: dvouramenné U s mezipodestou v hale 2 600 × 5 200 (líce 0 – 2600, 0 – 5200). */
export const Z1 = [
  flight(
    [
      [0, 300],
      [0, 2500],
    ],
    [
      [1000, 300],
      [1000, 2500],
    ],
  ),
  landing([
    [0, 2500],
    [2100, 2500],
    [2100, 3600],
    [0, 3600],
  ]),
  flight(
    [
      [2100, 2500],
      [2100, 300],
    ],
    [
      [1100, 2500],
      [1100, 300],
    ],
  ),
];

/** L v hale 3 600 × 3 600: rameno podél dolní stěny (+x), podesta v rohu, rameno podél pravé stěny (+y). */
export const L = [
  flight(
    [
      [300, 1000],
      [2600, 1000],
    ],
    [
      [300, 0],
      [2600, 0],
    ],
  ),
  landing('auto'),
  flight(
    [
      [2600, 1000],
      [2600, 3300],
    ],
    [
      [3600, 1000],
      [3600, 3300],
    ],
  ),
];

export const STRAIGHT = [
  flight(
    [
      [0, 200],
      [0, 5000],
    ],
    [
      [1000, 200],
      [1000, 5000],
    ],
  ),
];
