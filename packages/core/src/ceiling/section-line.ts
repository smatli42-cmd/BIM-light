// Řez podhledem pro rozvržení Dvě okna (maketa: „Řez A–A, horní část“ pod pohledem na strop): který řez podhledem
// vede, kudy vést nový a jaký výřez řezu podhled ukazuje. Řez sám zakládá příkaz section.create.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { segmentsCrossAt } from '../profile/contour.ts';
import { sectionFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { boxOf, type LevelBox } from './level-box.ts';
import { center } from './level-snap.ts';
import { edgesOf, insidePolys, ringsOf } from './segments.ts';
import type { CeilingSolved } from './solve.ts';

/** O kolik čára řezu a výřez přesahují obrys podhledu (mm): přes stěnu a kousek za ni. */
const OVER = 700;
/** Kolik pod stropem je v horní části řezu vidět (maketa 1 240 mm pod a 320 mm nad spodním lícem). */
const BELOW = 1240;
const ABOVE = 320;

const planBox = (s: CeilingSolved): LevelBox => boxOf(s.plan.flatMap((p) => p.outer));

/** Čára řezu: kratším směrem podhledu, středem ostrůvku, sníženiny nebo zvýšeného středu, jinak středem podhledu; `over` = přesah za obrys. */
export function ceilingSectionLine(s: CeilingSolved, levelId?: Id, over = OVER): [Vec2, Vec2] {
  const all = planBox(s);
  const own =
    s.levels.find((l) => l.level && l.id === levelId) ??
    s.levels.find((l) => l.level?.kind === 'island') ??
    s.levels.find((l) => l.level && l.level.kind !== 'band');
  const at = center(own ? boxOf(own.plan.flatMap((p) => p.outer)) : all);
  const upright = all.y1 - all.y0 <= all.x1 - all.x0;
  return upright
    ? [
        { x: Math.round(at.x), y: all.y0 - over },
        { x: Math.round(at.x), y: all.y1 + over },
      ]
    : [
        { x: all.x0 - over, y: Math.round(at.y) },
        { x: all.x1 + over, y: Math.round(at.y) },
      ];
}

/** První řez, který podhledem (nebo jeho úrovní `levelId`) prochází; pohledy (fasády) a řezy kusem nábytku ne. */
export function sectionThrough(m: Model, s: CeilingSolved, levelId?: Id): Section | null {
  const plan = s.levels.find((l) => l.level && l.id === levelId)?.plan ?? s.plan;
  const sides = ringsOf(plan).flatMap(edgesOf);
  const z = (s.bottom + s.structure) / 2;
  const cuts = (x: Section) =>
    x.points.slice(1).some((b, i) => {
      const a = x.points[i] as Vec2;
      return insidePolys(a, plan) || sides.some(([p, q]) => segmentsCrossAt(a, b, p, q));
    });
  return (
    Object.values(m.sections).find(
      (x) =>
        x.kind === 'section' &&
        !x.piece &&
        !x.ceilingDetail &&
        (!x.range || (x.range.bottom < z && x.range.top > z)) &&
        cuts(x),
    ) ?? null
  );
}

/** Výřez řezu s podhledem a stropem nad ním (mm výkresu řezu). */
export function ceilingSectionBox(s: CeilingSolved, section: Section): LevelBox {
  const f = sectionFrame({ ...section, depth: null });
  const us = s.plan.flatMap((p) => p.outer).map((p) => toFrame(f, p).u);
  const lowest = Math.min(s.bottom, ...s.levels.map((l) => l.bottom));
  return {
    x0: Math.max(0, Math.min(...us) - OVER),
    y0: Math.min(s.structure - BELOW, lowest - 300),
    x1: Math.min(f.length, Math.max(...us) + OVER),
    y1: s.structure + ABOVE,
  };
}
