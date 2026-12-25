// Kontrola terénních hran (navrh-teren T2): stejná pro příkaz i pro načtený soubor. Vrací česky první problém.
import { BREAKLINE_KINDS, END_RULES } from './breakline-types.ts';
import { insideCz, OUTSIDE } from './cuzk/heights.ts';
import { finite, isRec } from './valid-shape.ts';
import { saneHeight } from './survey/valid.ts';

export const MAX_BREAKLINES = 5000;
export const MAX_VERTICES = 2000;
/** Nejvíc vrcholů všech hran dohromady. */
export const MAX_TOTAL = 40_000;

const optional = (v: unknown, ok: (x: number) => boolean) =>
  v === undefined || (finite(v) && ok(v as number));

function verticesProblem(v: unknown): string | null {
  if (!Array.isArray(v) || v.length < 2 || v.length > MAX_VERTICES)
    return `hrana musí mít 2 až ${MAX_VERTICES} bodů`;
  for (const p of v as unknown[]) {
    if (!isRec(p) || !finite(p['e'], p['n'])) return 'hrana má chybný bod';
    if (!insideCz(p['e'] as number, p['n'] as number)) return OUTSIDE;
    const { z, low } = p;
    if (!optional(z, saneHeight) || !optional(low, saneHeight))
      return 'výška hrany musí být mezi 50 a 1700 m n. m.';
    if (low !== undefined && (z === undefined || (low as number) > (z as number)))
      return 'dolní výška musí být pod horní';
    if ((z === undefined) !== (p['from'] === undefined) || ![undefined, 'z', 'manual'].includes(p['from'] as string))
      return 'výška hrany nemá původ';
  }
  return null;
} // prettier-ignore

export function breaklineProblem(b: unknown): string | null {
  if (!isRec(b) || typeof b['id'] !== 'string' || typeof b['name'] !== 'string') return 'hrana nemá id a jméno';
  if (!(BREAKLINE_KINDS as readonly unknown[]).includes(b['kind'])) return 'neznámý druh hrany';
  if (b['sourceId'] !== undefined && typeof b['sourceId'] !== 'string') return 'hrana má chybné zaměření';
  const wrong = verticesProblem(b['vertices']) ?? (b['foot'] === undefined ? null : verticesProblem(b['foot']));
  if (wrong) return wrong;
  if (!optional(b['tolerance'], (v) => v >= 0.001 && v <= 1)) return 'odchylka musí být 0,1 až 100 cm';
  if (!optional(b['height'], (v) => v > 0 && v <= 20)) return 'výška zídky musí být do 20 m';
  const rules = [undefined, ...END_RULES] as readonly unknown[];
  if (!rules.includes(b['start']) || !rules.includes(b['end'])) return 'neznámé zakončení hrany';
  return [undefined, 'left', 'right'].includes(b['lowSide'] as string) ? null : 'strana musí být left nebo right';
} // prettier-ignore

export function breaklinesProblem(v: unknown): string | null {
  if (!Array.isArray(v)) return 'hrany musí být seznam';
  if (v.length > MAX_BREAKLINES) return `hran je víc než ${MAX_BREAKLINES}`;
  let total = 0;
  for (const b of v as unknown[]) {
    const wrong = breaklineProblem(b);
    if (wrong) return wrong;
    total += (b as { vertices: unknown[] }).vertices.length;
  }
  return total > MAX_TOTAL ? `hrany mají víc než ${MAX_TOTAL} bodů` : null;
}
