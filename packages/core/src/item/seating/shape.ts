// Tvar kusu osazeného v desce (jediné místo, kde osazení mění model): z těles šablony a osazení typu vyjde otvor
// (`cuts`), výška líce v soustavě kusu a u kusu pod deskou i jiná tělesa šablony. Výchozí osazení, na které je
// šablona nakreslená (dřez s lemem, umyvadlo na desce), vrátí tvar beze změny.
import type { ItemTemplate } from '../templates/spec.ts';
import type { ItemCut, ItemParams, ItemShape, ItemType } from '../types.ts';
import { bodyRange } from './layers.ts';
import { recessedCuts, underCuts } from './opening.ts';
import { seatingOf } from './resolve.ts';
import type { ResolvedSeating } from './types.ts';

const EPS = 0.01;
const cache = new WeakMap<ItemShape, Map<string, ItemShape>>();

const topOf = (c: ItemCut) => c.z + c.dz;

/** Líc desky, na který je šablona nakreslená (horní podstava dílu výřez, jinak počátek kusu). */
const drawnFace = (s: ItemShape) => Math.max(0, ...(s.cuts ?? []).map(topOf));

/** Výška líce desky v soustavě kusu (u kusu pod deskou spodního líce). */
export const faceHeight = (s: ItemShape): number => s.seat?.face ?? drawnFace(s);

function withCuts(s: ItemShape, cuts: readonly ItemCut[], seat: ItemShape['seat']): ItemShape {
  const { cuts: _, seat: _s, ...rest } = s;
  return { ...rest, ...(cuts.length && { cuts }), ...(seat && { seat }) };
}

function computed(s: ItemShape, seat: ResolvedSeating, rim: number | undefined): ItemShape {
  const body = bodyRange(s.boxes);
  const edge = rim ?? body.hi;
  if (seat.kind === 'under') return withCuts(s, underCuts(s.boxes, edge), { kind: 'under', face: edge });
  const face = seat.kind === 'top' ? body.lo : edge - (seat.above ?? 0);
  if (Math.abs(face - drawnFace(s)) < EPS) return s;
  // Na desku: jen otvory, které šablona dělá pod kusem (odpad); zapuštěné: obrys těla.
  const cuts =
    seat.kind === 'top'
      ? (s.cuts ?? []).filter((c) => topOf(c) <= face + EPS)
      : recessedCuts(s.boxes, s.cuts ?? [], face);
  return withCuts(s, cuts, { kind: seat.kind, face });
}

/** Tvar kusu na ploše hostitele podle osazení typu (jen horní líc; jinak platí tvar šablony). */
export function seatedShape(t: ItemTemplate, type: Pick<ItemType, 'seating'>, p: ItemParams): ItemShape {
  const seat = seatingOf(t, type, p);
  const base = (seat && t.buildSeated?.(p, seat.kind)) ?? t.build(p);
  if (!seat) return base;
  const rim = t.seating?.rim?.(p);
  const key = `${seat.kind}|${seat.above ?? ''}|${rim ?? ''}`;
  const known = cache.get(base) ?? new Map<string, ItemShape>();
  cache.set(base, known);
  const old = known.get(key);
  if (old) return old;
  const out = computed(base, seat, rim);
  known.set(key, out);
  return out;
}
