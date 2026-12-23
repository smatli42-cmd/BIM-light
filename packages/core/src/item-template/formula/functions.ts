// Funkce jazyka vzorců (navrh-p2b-sablony 5.1). Úhly ve stupních. `if` se vyhodnocuje líně v evaluate.ts.

/** Počet argumentů: přesně `min`, nebo `min` až `max` (`Infinity` = libovolně). */
export interface Arity {
  readonly min: number;
  readonly max: number;
}

const DEG = Math.PI / 180;
const one = { min: 1, max: 1 };

export const ARITY: Readonly<Record<string, Arity>> = {
  if: { min: 3, max: 3 },
  min: { min: 1, max: Infinity },
  max: { min: 1, max: Infinity },
  clamp: { min: 3, max: 3 },
  round: one,
  floor: one,
  ceil: one,
  roundto: { min: 2, max: 2 },
  abs: one,
  sqrt: one,
  sin: one,
  cos: one,
  tan: one,
  atan: one,
};

/** Chyba výpočtu funkce (česky); místo doplní volající. */
export class MathProblem extends Error {}

function tan(x: number): number {
  if (Math.abs(Math.cos(x * DEG)) < 1e-12) throw new MathProblem(`tan(${x}) není definován`);
  return Math.tan(x * DEG);
}

function roundTo(x: number, step: number): number {
  if (step <= 0) throw new MathProblem('krok roundTo musí být kladný');
  return Math.round(x / step) * step;
}

function clamp(x: number, lo: number, hi: number): number {
  if (lo > hi) throw new MathProblem(`clamp: dolní mez ${lo} je větší než horní ${hi}`);
  return Math.min(hi, Math.max(lo, x));
}

function sqrt(x: number): number {
  if (x < 0) throw new MathProblem(`odmocnina ze záporného čísla (${x})`);
  return Math.sqrt(x);
}

/** Číselné funkce (bez `if`). */
export const FUNCTIONS: Readonly<Record<string, (...a: number[]) => number>> = {
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  clamp,
  round: (x) => Math.round(x),
  // 0,3 / 0,1 = 2,9999… je celé číslo 3 (stejná tolerance jako u porovnání).
  floor: (x) => Math.floor(x + 1e-9),
  ceil: (x) => Math.ceil(x - 1e-9),
  roundto: roundTo,
  abs: (x) => Math.abs(x),
  sqrt,
  sin: (x) => Math.sin(x * DEG),
  cos: (x) => Math.cos(x * DEG),
  tan,
  atan: (x) => Math.atan(x) / DEG,
};
