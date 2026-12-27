// Řez na výkrese podhledů (P6): vede největším podhledem a má dvě výškové kóty, od podlahy k podhledu a od podhledu ke
// stropu. Čára, kterou program sám položil, jde za ostrůvkem; posunutou rukou nechá být.
import { ceilingSectionLine } from '../ceiling/section-line.ts';
import type { CeilingSolved } from '../ceiling/solve.ts';
import { BASE_LEVEL } from '../ceiling/types.ts';
import { sectionAnnotationLayer } from '../commands/section/annotation-layer.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimension, SectionDimRef } from '../section-dim/types.ts';
import { sectionFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { Box } from '../sheet/source.ts';
import { mainCeiling } from './plan-pairs.ts';
import { FLOOR, STRUCTURE } from './refs.ts';

/** Kolik řezu je vidět vedle podhledu, pod podlahou a nad stropem (mm); vlevo je místo pro výškové kóty. */
const LEFT = 950;
const RIGHT = 600;
const UNDER = 150;
const OVER = 260;
/** Přesah čáry nového řezu za podhled (mm papíru): šipka s písmenem stojí mezi stěnou a kótami. */
export const MARK_OVER = 9;
/** Kótovací čára od levého okraje kresby (mm papíru). */
const LINE = 6;

/** Výřez řezu na výkrese (mm kresby řezu). */
export function sectionCrop(s: CeilingSolved, section: Section): Box {
  const f = sectionFrame({ ...section, depth: null });
  const us = s.plan.flatMap((p) => p.outer).map((p) => toFrame(f, p).u);
  return {
    min: { x: Math.min(...us) - LEFT, y: s.floor - UNDER },
    max: { x: Math.max(...us) + RIGHT, y: s.structure + OVER },
  };
}

export type AutoDim = Pick<SectionDimension, 'orientation' | 'a' | 'b' | 'offset'>;

/** Výškové kóty řezu podle podhledu, kterým vede. */
export function sectionAutoDims(m: Model, section: Section, storeyId: Id): AutoDim[] {
  const s = mainCeiling(m, storeyId);
  if (!s) return [];
  const ref = (level: string): SectionDimRef => ({ kind: 'ceiling', ceilingId: s.ceiling.id, level });
  const offset = sectionCrop(s, section).min.x + LINE * section.scale;
  return [
    { orientation: 'vertical', a: ref(FLOOR), b: ref(BASE_LEVEL), offset },
    { orientation: 'vertical', a: ref(BASE_LEVEL), b: ref(STRUCTURE), offset },
  ];
}

export function addDims(m: Model, section: Section, dims: readonly AutoDim[], newId: IdGenerator): Model {
  const annotationLayerId = sectionAnnotationLayer(m, section);
  const own = dims.map((d) => ({
    ...d,
    id: newId(),
    sectionId: section.id,
    annotationLayerId,
    locked: false,
  }));
  return { ...m, sectionDims: { ...m.sectionDims, ...Object.fromEntries(own.map((d) => [d.id, d])) } };
}

const refsOf = (d: AutoDim) => JSON.stringify([d.a, d.b]);

/** Kóty na místě, kam je položil program, jdou na nové místo. */
export function moveDims(m: Model, sectionId: Id, was: readonly AutoDim[], now: readonly AutoDim[]): Model {
  const moved = Object.values(m.sectionDims).flatMap((d): SectionDimension[] => {
    if (d.sectionId !== sectionId) return [];
    // Pořadí kót je stálé: když je hlavní jiný podhled, dostane tatáž kóta jeho výšky.
    const i = was.findIndex((x) => refsOf(x) === refsOf(d));
    const [a, b] = [was[i], now[i]];
    if (!a || !b) return [];
    const offset = Math.abs(a.offset - d.offset) > 0.5 ? d.offset : b.offset;
    if (Math.abs(offset - d.offset) < 1e-6 && refsOf(b) === refsOf(d)) return [];
    return [{ ...d, a: b.a, b: b.b, offset }];
  });
  if (!moved.length) return m;
  return { ...m, sectionDims: { ...m.sectionDims, ...Object.fromEntries(moved.map((d) => [d.id, d])) } };
}

const sameLine = (a: readonly Vec2[], b: readonly Vec2[]) =>
  a.length === b.length && a.every((p, i) => dist(p, b[i] as Vec2) < 1);

/** Řez výkresu za podhledem: čára, dokud na ni uživatel nesáhl, a kóty. */
export function followMainSection(b: Model, m: Model, sectionId: Id, storeyId: Id): Model {
  const [was, now] = [b.sections[sectionId], m.sections[sectionId]];
  const [old, s] = [mainCeiling(b, storeyId), mainCeiling(m, storeyId)];
  if (!was || !now || !old || !s) return m;
  // Řez z rozvržení Dvě okna přesahuje víc než řez založený výkresem.
  const over = [undefined, MARK_OVER * was.scale].find((k) =>
    sameLine(now.points, ceilingSectionLine(old, undefined, k)),
  );
  const line = ceilingSectionLine(s, undefined, over);
  const auto = sameLine(now.points, ceilingSectionLine(old, undefined, over));
  const own = auto && !sameLine(now.points, line);
  const next = own ? { ...now, points: line } : now;
  const out = own ? { ...m, sections: { ...m.sections, [next.id]: next } } : m;
  return moveDims(out, sectionId, sectionAutoDims(b, was, storeyId), sectionAutoDims(out, next, storeyId));
}
