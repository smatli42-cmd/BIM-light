// Afinní matice PDF [a, b, c, d, e, f] (stejná úmluva jako pdf.js): bod (x, y) → (a·x + c·y + e, b·x + d·y + f).
export type Matrix = readonly [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** m1 × m2: nejdřív m2, pak m1 (jako Util.transform v pdf.js). */
export function mul(m1: Matrix, m2: Matrix): Matrix {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

export const apply = (m: Matrix, x: number, y: number): [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

/** Délka vektoru (x, y) po lineární části matice. */
export const vecLen = (m: Matrix, x: number, y: number): number =>
  Math.hypot(m[0] * x + m[2] * y, m[1] * x + m[3] * y);

/** Průměrné měřítko matice (pro tloušťku čáry). */
export const scaleOf = (m: Matrix): number => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

/** Matice z argumentu pdf.js (pole nebo Float32Array se 6 čísly); jinak null. */
export function asMatrix(a: unknown): Matrix | null {
  if (!(Array.isArray(a) || ArrayBuffer.isView(a))) return null;
  const n = Array.from(a as ArrayLike<unknown>);
  return n.length === 6 && n.every((x) => typeof x === 'number') ? (n as unknown as Matrix) : null;
}
