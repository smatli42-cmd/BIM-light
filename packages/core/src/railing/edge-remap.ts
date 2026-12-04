// Úsek zábradlí po hraně desky je uložený čísly bodů obrysu (from → to proti směru hodin). Když se obrys
// změní, čísla se přemapují podle polohy bodů, aby zábradlí zůstalo na stejných hranách (revize 25-1):
// bod přibyl / ubyl, obrys začíná jinde, deska se zrcadlí. Uložený tvar se nemění.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Railing, RailingSegment } from './types.ts';

export interface EdgeSpan {
  readonly from: number;
  readonly to: number;
}

const TOL = 0.5;
const mod = (i: number, n: number) => ((i % n) + n) % n;

/** Pro každý bod starého obrysu číslo bodu nového obrysu na stejném místě, nebo -1 (bod zmizel / pohnul se). */
function matches(old: readonly Vec2[], next: readonly Vec2[]): number[] {
  const used = new Set<number>();
  return old.map((p) => {
    const j = next.findIndex((q, k) => !used.has(k) && dist(p, q) <= TOL);
    if (j >= 0) used.add(j);
    return j;
  });
}

/**
 * Čísla úseku v novém obrysu; null = hrany úseku z obrysu zmizely (zbyl nejvýš jeden jeho bod).
 * - Žádný bod nezůstal na místě (posun, otočení celé desky): čísla platí dál.
 * - Stejný počet bodů a všechny, které zůstaly, jsou posunuté o stejný počet míst: posune se i úsek
 *   (tažení bodu, přepočet vázané desky, obrys zadaný od jiného bodu).
 * - Jinak úsek drží své body, které v obrysu zůstaly: od prvního po poslední (nové body mezi nimi k němu patří).
 */
export function remapEdgeSpan(old: readonly Vec2[], next: readonly Vec2[], s: EdgeSpan): EdgeSpan | null {
  const n = old.length;
  if (!n || !next.length) return null;
  const match = matches(old, next);
  const hits = match.flatMap((j, i) => (j >= 0 ? [mod(j - i, n)] : []));
  if (!hits.length) return s;
  const f = mod(s.from, n);
  const t = mod(s.to, n);
  if (n === next.length && hits.every((k) => k === hits[0])) {
    const k = hits[0] ?? 0;
    return { from: mod(f + k, n), to: mod(t + k, n) };
  }
  const count = t === f ? n : mod(t - f, n);
  const alive = Array.from({ length: count + 1 }, (_, c) => match[(f + c) % n] ?? -1).filter((j) => j >= 0);
  const a = alive[0];
  const b = alive.at(-1);
  if (a === undefined || b === undefined) return null;
  if (t === f) return { from: a, to: a };
  return a === b ? null : { from: a, to: b };
}

/** Zrcadlení obrátí pořadí bodů obrysu (`mapOutline`): bod i je po něm n − 1 − i a úsek jde obráceně. */
export const mirroredSpan = (n: number, s: EdgeSpan): EdgeSpan =>
  n ? { from: mod(n - 1 - s.to, n), to: mod(n - 1 - s.from, n) } : s;

/** Úseky zábradlí po hranách desek, které se právě zrcadlily na místě, zůstanou na svých hranách. */
export function mirrorSlabEdges(model: Model, slabIds: ReadonlySet<Id>): Model {
  const flip = (s: RailingSegment): RailingSegment => {
    const slab = s.kind === 'slab-edge' && slabIds.has(s.slabId) ? model.elements[s.slabId] : undefined;
    return s.kind === 'slab-edge' && slab?.category === 'slab'
      ? { ...s, ...mirroredSpan(slab.outline.length, s) }
      : s;
  };
  const changed: Railing[] = [];
  for (const r of Object.values(model.railings ?? {})) {
    if (!r.segments.some((s) => s.kind === 'slab-edge' && slabIds.has(s.slabId))) continue;
    changed.push({ ...r, segments: r.segments.map(flip) });
  }
  if (!changed.length) return model;
  return { ...model, railings: { ...model.railings, ...Object.fromEntries(changed.map((r) => [r.id, r])) } };
}
