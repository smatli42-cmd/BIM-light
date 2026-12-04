// Hledání nečísel (NaN, ±nekonečno) v modelu (revize 02-2). JSON je neumí: `JSON.stringify` je tiše zapíše
// jako `null` a uložený soubor by měl v souřadnici prázdno. Editor proto odmítne příkaz, jehož výsledek
// nečíslo obsahuje, a uložení projektu nečíslo odmítne (záchranné stažení ne).
import type { Model } from './types.ts';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Cesta k prvnímu nečíslu v hodnotě („elements › w1 › path › start › x“), jinak null. */
export function nonFinitePath(value: unknown, at: readonly string[] = []): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? null : at.join(' › ');
  if (!isObject(value)) return null;
  const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value);
  for (const [k, v] of entries) {
    const hit = nonFinitePath(v, [...at, k]);
    if (hit !== null) return hit;
  }
  return null;
}

/**
 * Nečíslo v tom, co příkaz změnil. Model je neměnný a nezměněné části sdílí, proto se hluboce prochází jen
 * záznamy, které mají jiný objekt než před příkazem (cena úměrná změně, ne velikosti modelu).
 */
export function nonFiniteChange(before: Model, after: Model): string | null {
  const b = before as unknown as Record<string, unknown>;
  for (const [part, value] of Object.entries(after)) {
    const old = b[part];
    if (value === old) continue;
    if (!isObject(value) || !isObject(old) || Array.isArray(value)) {
      const hit = nonFinitePath(value, [part]);
      if (hit !== null) return hit;
      continue;
    }
    for (const [key, v] of Object.entries(value)) {
      if (v === old[key]) continue;
      const hit = nonFinitePath(v, [part, key]);
      if (hit !== null) return hit;
    }
  }
  return null;
}

/** Text hlášky pro uživatele. */
export const nonFiniteMessage = (path: string) => `Neplatné číslo (nečíslo nebo nekonečno) v ${path}`;
