// Souřadnice ze souboru → S-JTSK (navrh-teren 3.2): pořadí os, znaménka a jednotky pozná z velikosti čísel. V celé
// republice je X větší než Y, takže se osy nedají splést; co na S-JTSK nesedí, potřebuje posun od uživatele.
import type { JtskPoint } from '../types.ts';

/** Meze S-JTSK v ČR (m). */
const Y = [431_000, 905_000] as const;
const X = [935_000, 1_228_000] as const;
export const isY = (v: number) => v >= Y[0] && v <= Y[1];
export const isX = (v: number) => v >= X[0] && v <= X[1];

/** Zkoušené jednotky: metry, milimetry, centimetry. */
export const UNITS = [1, 0.001, 0.01] as const;

export interface Placing {
  readonly unit: number;
  readonly order: 'yx' | 'xy';
  /** Čísla v souboru jsou záporná (výkres se severem nahoře). */
  readonly negative: boolean;
  /** Znaménka obou čísel ve výkresu, když nejsou stejná. */
  readonly signs?: readonly [first: number, second: number];
  /** Výkres je zrcadlený (osy mají opačný smysl otáčení než mapa); souřadnice ho srovnají. */
  readonly mirrored?: true;
  readonly shift?: readonly [y: number, x: number];
}

export const median = (list: readonly number[]): number => {
  const s = [...list].sort((a, b) => a - b);
  return s[s.length >> 1] ?? NaN;
};

/** Dvojice čísel leží v ČR; vrátí jednotku a pořadí. */
export function fits(a: number, b: number): Pick<Placing, 'unit' | 'order'> | null {
  const [p, q] = [Math.abs(a), Math.abs(b)];
  for (const unit of UNITS) {
    if (isY(p * unit) && isX(q * unit)) return { unit, order: 'yx' };
    if (isX(p * unit) && isY(q * unit)) return { unit, order: 'xy' };
  }
  return null;
}

/** Jak čísla převést; null = na S-JTSK nesedí a je potřeba posun. `drawing` = výkres, osa x na východ. */
export function placingOf(
  pairs: readonly (readonly [number, number])[],
  o: { order?: 'yx' | 'xy' | undefined; shift?: readonly [number, number] | undefined; drawing?: boolean },
): Placing | null {
  const [a, b] = [median(pairs.map((p) => p[0])), median(pairs.map((p) => p[1]))];
  const negative = a < 0 && b < 0;
  if (o.shift) {
    // Místní souřadnice výkresu mají východ doprava, seznam bodů Y a X kladné.
    return { unit: 1, order: o.order ?? 'yx', negative: negative || !!o.drawing, shift: o.shift };
  }
  const got = fits(a, b);
  if (!got) return null;
  const order = o.order ?? got.order;
  const [sa, sb] = [a < 0 ? -1 : 1, b < 0 ? -1 : 1] as const;
  // Východ = −Y, sever = −X: prohozené osy nebo opačné znaménko jen u jedné otočí výkres naruby.
  const mirrored = !!o.drawing && sa * sb * (order === 'yx' ? 1 : -1) < 0;
  return {
    ...got,
    order,
    negative,
    ...(sa !== sb && { signs: [sa, sb] as const }),
    ...(mirrored && { mirrored }),
  };
}

/** Bod S-JTSK (m, východ a sever) z dvojice čísel. */
export function placed(p: Placing, a: number, b: number): JtskPoint {
  const [sa, sb] = p.signs ?? (p.negative ? [-1, -1] : [1, 1]);
  const [y, x] = p.order === 'yx' ? [a * sa, b * sb] : [b * sb, a * sa];
  const round = (v: number) => Math.round(v * 1e4) / 1e4;
  return [round(-(y * p.unit + (p.shift?.[0] ?? 0))), round(-(x * p.unit + (p.shift?.[1] ?? 0)))];
}

/** Bod S-JTSK zpátky v souřadnicích výkresu. */
export function unplaced(p: Placing, e: number, n: number): readonly [number, number] {
  const [sa, sb] = p.signs ?? (p.negative ? [-1, -1] : [1, 1]);
  const y = (-e - (p.shift?.[0] ?? 0)) / p.unit;
  const x = (-n - (p.shift?.[1] ?? 0)) / p.unit;
  return p.order === 'yx' ? [y * sa, x * sb] : [x * sa, y * sb];
}

const NUMBER = /^[+-]?\d+(?:[.,]\d+)?$/;
/** Číslo s desetinnou tečkou i čárkou; jiný text null. */
export const numberOf = (t: string): number | null => (NUMBER.test(t) ? Number(t.replace(',', '.')) : null);

/** Výška 0 nebo prázdná je chybějící. */
export const known = (z: number | null) => (z === null || z === 0 ? null : z);
/** Výška napsaná v textu výkresu; nula nebo jiný text null. */
export const valueOf = (t: string) => known(numberOf(t.replace(/^\+/, '')));
