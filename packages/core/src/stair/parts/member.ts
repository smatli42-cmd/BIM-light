// Prut skladby (`member`, navrh-schodiste-ai-2 část 2.7; etapa K4b): zatím jen vřeteno – svislá trubka ve
// středu oblouku ramene (pravidlo „ve středu oblouku“). Stojí od nosné úrovně u nástupu (nebo od začátku
// ramene) a končí o `extend` nad stupnicí posledního stupně ramene (madlo, ukončení vřetena). Kruh se kreslí
// jako mnohoúhelník (24 stran), v půdorysu je vřeteno proříznuté rovinou řezu.
import { add, mul, vec, type Vec2 } from '../../geometry/index.ts';
import type { StairGeometry } from '../geometry.ts';
import type { StairRun } from '../layout.ts';
import { p3, prism } from '../prism.ts';
import { treadTop } from '../run-steps.ts';
import type { StairSolid } from '../solids.ts';
import { bearingLevel } from './ends.ts';
import { onFlight, partsOfKind, type StairMemberPart, type StairPart } from './types.ts';

const SIDES = 24;

/** Obrys vřetena (mnohoúhelník opsaný kružnici průměru d). */
export function spindleOutline(center: Vec2, d: number): Vec2[] {
  const r = d / 2 / Math.cos(Math.PI / SIDES);
  return Array.from({ length: SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / SIDES;
    return add(center, mul(vec(Math.cos(a), Math.sin(a)), r));
  });
}

/** Vřetena na rameni (jen rameno po oblouku). */
export function spindlesOn(parts: readonly StairPart[], run: StairRun): StairMemberPart[] {
  if (!run.arc) return [];
  return partsOfKind(parts, 'member').filter((p) => p.at === 'center' && onFlight(p, run.index));
}

/** Rozsah vřetena ve výšce (spodek, vršek). */
export function spindleRange(g: StairGeometry, run: StairRun, p: StairMemberPart): [number, number] {
  const z0 = run.index === 0 ? bearingLevel(g.bottom, p.foot, g.floors?.foot) : run.zStart;
  return [z0, treadTop(g, run, run.treads) + p.extend];
}

/** Tělesa vřeten ramene. */
export function memberRun(
  g: StairGeometry,
  run: StairRun,
  parts: readonly StairPart[],
  mat: (p: StairPart) => string | null,
): StairSolid[] {
  const c = run.arc?.center;
  if (!c) return [];
  return spindlesOn(parts, run).map((p, i) => {
    const ring = spindleOutline(c, p.diameter);
    const [z0, z1] = spindleRange(g, run, p);
    return {
      faces: prism(
        ring.map((q) => p3(q, z0)),
        ring.map((q) => p3(q, z1)),
      ),
      key: `run:${run.index + 1}:member:${i + 1}`,
      materialId: mat(p),
      partId: p.id,
    };
  });
}
