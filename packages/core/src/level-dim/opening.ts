// Výškové kóty otvoru v řezu a pohledu (ČSN 01 3420; Revit Spot Elevation na hraně okna): parapet a
// nadpraží. Praporek je vázaný na otvor – uložené `at` je posun od osy otvoru na výkrese, takže posun
// otvoru (i se stěnou) posune kótu. Otvor je v řezu vidět, když ho rovina řezu protíná, nebo když leží
// ve stěně natočené k pozorovateli (pohled, fasáda) v hloubce pohledu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { openingLevels, openingSpan } from '../opening/geometry.ts';
import { pathIntersections, type Path } from '../geometry/index.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { Opening } from '../opening/types.ts';
import { atFrame, effectiveFrame, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { sectionElements } from '../section/visible.ts';
import { getWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { LevelDimension, LevelRef } from './types.ts';
import { terrainMarkInSection } from './terrain-section.ts';

export interface OpeningInSection {
  /** Osa otvoru a jeho rozsah na výkrese (mm). */
  readonly u: number;
  readonly u0: number;
  readonly u1: number;
}

/** Kde otvor leží na výkrese řezu, nebo null (není vidět). */
export function openingInSection(model: Model, s: Section, o: Opening): OpeningInSection | null {
  const host = model.elements[o.hostId];
  if (!host || host.category !== 'wall') return null;
  const f = effectiveFrame(model.sectionPresets, s);
  const path = getWall(model, o.hostId).path;
  const { s0, s1 } = openingSpan(o);
  const [a, m, b] = [s0, (s0 + s1) / 2, s1].map((x) => toFrame(f, stationAt(path, x).point));
  if (!a || !m || !b) return null;
  const [u0, u1] = [Math.min(a.u, b.u), Math.max(a.u, b.u)];
  if (u1 < 0 || u0 > f.length) return null;
  const parts = f.parts.filter((p) => m.u >= p.u0 - 1 && m.u <= p.u1 + 1);
  const cut = parts.some((p) => (a.d - p.d0) * (b.d - p.d0) <= 0);
  const seen =
    u1 - u0 > o.width / 2 &&
    parts.some((p) => m.d - p.d0 >= 0 && m.d - p.d0 <= f.depth && !hidden(model, s, o, f, m.u, p.d0));
  return cut || seen ? { u: m.u, u0, u1 } : null;
}

const walls = new WeakMap<Model, WeakMap<Section, readonly Wall[]>>();

/** Stěny kreslené v řezu (skrytá stěna, vypnutá vrstva ani jiná varianta nic nezakrývá). */
function shownWalls(model: Model, s: Section): readonly Wall[] {
  const bySection = walls.get(model) ?? new WeakMap<Section, readonly Wall[]>();
  walls.set(model, bySection);
  const list = bySection.get(s) ?? sectionElements(model, s).walls.map((x) => x.wall);
  bySection.set(s, list);
  return list;
}

/**
 * Zakrývá otvor jiná stěna? Paprsek od osy otvoru k rovině pohledu protne stěnu, jejíž výška zasahuje
 * do výšky otvoru (stěny domu za průčelím nejsou v pohledu vidět – skryté čáry se nekreslí).
 */
function hidden(model: Model, s: Section, o: Opening, f: SectionFrame, u: number, d0: number): boolean {
  const host = getWall(model, o.hostId);
  const z = openingLevels(model, o, host);
  const mid = stationAt(host.path, (openingSpan(o).s0 + openingSpan(o).s1) / 2).point;
  const ray: Path = { kind: 'line', start: mid, end: atFrame(f, u, d0) };
  return shownWalls(model, s).some((w) => {
    if (w.id === o.hostId) return false;
    const h = wallHeight(model, w);
    return h.top > z.bottom && h.bottom < z.top && pathIntersections(ray, w.path).length > 0;
  });
}

/**
 * Osa otvoru (roh kóty terénu) na výkrese, je-li kóta vázaná na otvor (terén); jinak 0 (poloha je absolutní).
 */
function base(model: Model, s: Section, ref: LevelRef): number | null {
  if (ref.kind === 'terrainMark') return terrainMarkInSection(model, s, ref.planLevelDimId)?.u ?? null;
  if (ref.kind !== 'opening') return 0;
  const o = model.openings[ref.openingId];
  return o ? (openingInSection(model, s, o)?.u ?? null) : null;
}

/** Poloha praporku po výkrese (mm od levého okraje); null = otvor v řezu není vidět. */
export function levelDimX(model: Model, s: Section, d: Pick<LevelDimension, 'ref' | 'at'>): number | null {
  const b = base(model, s, d.ref);
  return b === null ? null : b + d.at;
}

/** Uložená poloha z polohy po výkrese (u otvoru posun od jeho osy). */
export function storedAt(model: Model, s: Section, ref: LevelRef, u: number): number {
  return u - (base(model, s, ref) ?? 0);
}

/** Otvory viditelné v řezu (pro cíle kót a příkaz „Okótovat otvory“). */
export function sectionOpenings(model: Model, s: Section): { id: Id; at: OpeningInSection }[] {
  return Object.values(model.openings).flatMap((o) => {
    const at = openingInSection(model, s, o);
    return at ? [{ id: o.id, at }] : [];
  });
}

/** Otvory viditelné v řezu, kterým chybí výšková kóta parapetu nebo nadpraží. */
export function openingsWithoutLevels(model: Model, s: Section): Id[] {
  const has = new Set(
    Object.values(model.levelDims).flatMap((d) =>
      d.sectionId === s.id && d.ref.kind === 'opening' ? [`${d.ref.openingId}:${d.ref.edge}`] : [],
    ),
  );
  return sectionOpenings(model, s).flatMap(({ id }) =>
    has.has(`${id}:sill`) && has.has(`${id}:head`) ? [] : [id],
  );
}
