// Anotace řezu schodištěm (K5, navrh-schodiste-2 část 5.1: „výškové kóty všech podest (čistá i hrubá),
// světlé výšky“; Rozhodl Code 144): u každé podesty praporek čisté úrovně nad čarou a hrubé pod ní (jen když
// se liší), světlá výška = svislá kóta od podlahy u nástupu a od každé podesty ke spodnímu líci nejbližší
// desky nad bodem (otvor v desce se přeskočí). Výsledek jsou běžné výškové kóty a kóty v řezu – navázané
// na schodiště a desky, takže se přepočítají samy (základ 4).
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { pointInSlab } from '../slab/pick.ts';
import { allSlabs } from '../slab/queries.ts';
import { landingLevels } from './dim-plan.ts';
import { flightDir, flightZones } from './footprint.ts';
import { stairGeometryOf } from './geometry.ts';
import { stairLandingLevel } from './levels.ts';
import type { Stair } from './types.ts';

export interface LevelSpec {
  readonly ref: LevelRef;
  readonly at: number;
  readonly below: boolean;
}

export interface ClearSpec {
  readonly a: LevelRef;
  readonly b: LevelRef;
  readonly offset: number;
}

/** Nejnižší deska nad bodem (spodní líc nad úrovní z), mimo otvory v deskách; null = žádná. */
export function slabAbove(model: Model, p: Vec2, z: number): Id | null {
  const holes = Object.values(model.slabOpenings);
  const hit = allSlabs(model)
    .filter((s) => s.variant.kind === 'main' && pointInSlab(s, p))
    .filter((s) => !holes.some((o) => o.hostIds.includes(s.id) && pointInPolygon(p, o.outline)))
    .map((s) => ({ id: s.id, bottom: slabLevels(model, s).bottom }))
    .filter((s) => s.bottom > z + 100)
    .sort((a, b) => a.bottom - b.bottom)[0];
  return hit?.id ?? null;
}

/** Výškové kóty podest a světlé výšky pro řez `sec` schodištěm `s`. */
export function stairSectionAnnotations(
  model: Model,
  s: Stair,
  sec: Section,
): { levels: LevelSpec[]; clear: ClearSpec[] } {
  const f = effectiveFrame(model.sectionPresets, sec);
  const g = stairGeometryOf(model, s);
  const first = flightZones(s.footprint)[0];
  if (typeof g === 'string' || !first) return { levels: [], clear: [] };
  const levels: LevelSpec[] = [];
  const clear: ClearSpec[] = [];
  const gap = 4 * sec.scale;
  for (const l of landingLevels(model, s)) {
    const u = toFrame(f, l.point).u;
    const ref: LevelRef = { kind: 'stair', stairId: s.id, zone: l.zone };
    const rough: LevelRef = { ...ref, rough: true };
    levels.push({ ref, at: u, below: false });
    const [z, zr] = [stairLandingLevel(model, s.id, l.zone), stairLandingLevel(model, s.id, l.zone, true)];
    if (z !== null && zr !== null && Math.abs(z - zr) > 0.5) levels.push({ ref: rough, at: u, below: true });
    const slab = z === null ? null : slabAbove(model, l.point, z);
    if (slab) clear.push({ a: ref, b: { kind: 'edge', elementId: slab, edge: 'bottom' }, offset: u + gap });
  }
  // Světlá výška u nástupu: podlaha podlaží nástupu před první podstupnicí.
  const d = flightDir(first.z);
  const c = add(mul(add(first.z.left[0] as Vec2, first.z.right[0] as Vec2), 0.5), mul(d, -300));
  const slab = slabAbove(model, c, g.bottom);
  if (slab)
    clear.push({
      a: { kind: 'storey', storeyId: s.storeyId },
      b: { kind: 'edge', elementId: slab, edge: 'bottom' },
      offset: toFrame(f, c).u,
    });
  return { levels, clear };
}
