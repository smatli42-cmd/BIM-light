// Hlášení, že je nad částí podhledu konstrukce níž, než podhled leží: co to je, kolik plochy a na které straně.
// Zadanou výšku ani podhled program nemění.
import { decimalText } from '../geometry/round.ts';
import { polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { zAt } from '../wall-roof/underside.ts';
import { facesOver, lowParts, type AboveFace } from './above.ts';
import { boxOf } from './level-box.ts';
import { isDormerCeiling, type CeilingSolved } from './solve.ts';

/** Menší plocha je jen zaokrouhlení hrany (mm²). */
const LEAST = 1e4;

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');
const NAMES: Readonly<Record<AboveFace['kind'], string>> = { roof: 'střecha', slab: 'stropní deska' };

export interface LowerPlace {
  readonly text: string;
  /** Nejnižší místo v půdorysu. */
  readonly at: Vec2;
}

/** Strana podhledu, na které body leží; u bodů po celé ploše nic. */
function sideOf(s: CeilingSolved, pts: readonly Vec2[]): string {
  const [all, own] = [boxOf(s.plan.flatMap((p) => p.outer)), boxOf(pts)];
  const third = (a: number, b: number, lo: number, hi: number, names: readonly [string, string]) => {
    const mid = (lo + hi) / 2;
    if (b <= mid) return [names[0]];
    return a >= mid ? [names[1]] : [];
  };
  const where = [
    ...third(own.y0, own.y1, all.y0, all.y1, ['dole', 'nahoře']),
    ...third(own.x0, own.x1, all.x0, all.x1, ['vlevo', 'vpravo']),
  ];
  return where.length ? ` ${where.join(' ')} v půdorysu` : '';
}

/** Místa s nižší konstrukcí, jedno za každý druh konstrukce. */
export function lowerPlaces(m: Model, s: CeilingSolved): LowerPlace[] {
  if (isDormerCeiling(s.ceiling)) return [];
  const faces = facesOver(m, s.ceiling, s.plan, s.floor);
  const parts = s.levels.flatMap((l) => lowParts(faces, l.plan, l.bottom));
  // V podkroví podhled pod střechou nekončí, vede po ní.
  const kinds = s.apex === null ? (['roof', 'slab'] as const) : (['slab'] as const);
  return kinds.flatMap((kind): LowerPlace[] => {
    const own = parts.filter((p) => p.face.kind === kind);
    const area = own.reduce((a, p) => a + polygonsArea(p.polygons), 0);
    if (area < LEAST) return [];
    const pts = own.flatMap((p) =>
      p.polygons.flatMap((q) => q.outer.map((at) => ({ at, z: zAt(p.face, at) }))),
    );
    const low = pts.reduce((a, b) => (b.z < a.z ? b : a));
    const size = decimalText(area / 1e6, 2);
    const side = sideOf(
      s,
      pts.map((p) => p.at),
    );
    const text =
      `Nad ${size} m² podhledu${side} je ${NAMES[kind]} níž, nejníž ${mm(low.z - s.floor)} mm nad podlahou. ` +
      'Podhled tam končí, zadaná výška zůstala.';
    return [{ text, at: { x: Math.round(low.at.x), y: Math.round(low.at.y) } }];
  });
}
