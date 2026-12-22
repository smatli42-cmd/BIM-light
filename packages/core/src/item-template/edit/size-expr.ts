// Celkový rozměr kusu ve směru osy jako vzorec (PS6): „Přes celou šířku kusu“ má zapsat `šířka`, ne číslo.
// Pořadí: míra pojmenovaná šířka / hloubka / výška, jiná délková míra rovná obálce, nejvzdálenější hrana dílu.
import type { CustomTemplateDef, Formula, PartDef } from '../custom-types.ts';
import { REPEAT_NAMES } from '../formula/names.ts';
import { evaluateDraft } from './draft-eval.ts';
import { plus } from './expr.ts';
import { formulaValue } from './formula-problem.ts';
import { formulaNames } from './map-formulas.ts';

export type Axis = 'x' | 'y' | 'z';
export const SIZE_OF = { x: 'dx', y: 'dy', z: 'dz' } as const;
const NAMES: Readonly<Record<Axis, readonly string[]>> = {
  x: ['šířka', 'sirka', 'délka', 'delka'],
  y: ['hloubka'],
  z: ['výška', 'vyska'],
};
const ENVELOPE = { x: 'w', y: 'd', z: 'h' } as const;

/** Vzorec dílu bez proměnných kopie (`i`, `n`) – jen takový smí převzít jiný díl. */
export const isPlain = (f: Formula | undefined): f is Formula =>
  f !== undefined && !formulaNames(f).some((n) => REPEAT_NAMES.includes(n));

/** Vzdálená hrana dílu (poloha + rozměr); null = díl rozměr nemá nebo závisí na kopii. */
export function farEdge(p: PartDef, axis: Axis): string | null {
  const [at, size] = [p[axis], p[SIZE_OF[axis]]];
  return isPlain(at) && isPlain(size) ? plus(at, size) : null;
}

/** Míra šablony, která je celkovým rozměrem kusu ve směru osy; undefined = žádná není. */
export function sizeMeasure(d: CustomTemplateDef, axis: Axis): string | undefined {
  const lengths = d.params.filter((p) => p.unit === 'mm' && !p.options);
  const named = lengths.find((p) => NAMES[axis].includes(p.key.toLowerCase()));
  if (named) return named.key;
  const env = evaluateDraft(d).envelope[ENVELOPE[axis]];
  return env > 0 ? lengths.find((p) => p.default === env)?.key : undefined;
}

/** Celkový rozměr kusu jako vzorec; bez míry podle nejvzdálenější hrany ostatních dílů, jinak číslo obálky. */
export function sizeExpr(d: CustomTemplateDef, axis: Axis, skip?: string): string {
  const key = sizeMeasure(d, axis);
  if (key) return key;
  const { values, envelope } = evaluateDraft(d);
  const edges = d.parts
    .filter((p) => p.id !== skip)
    .flatMap((p) => {
      const f = farEdge(p, axis);
      const v = f === null ? null : formulaValue(f, values);
      return f !== null && typeof v === 'number' ? [{ f, v }] : [];
    })
    .sort((a, b) => b.v - a.v);
  return edges[0]?.f ?? String(Math.round(envelope[ENVELOPE[axis]]));
}
