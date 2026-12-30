// Řez na výkrese podhledů (P6): vede největším podhledem a má dvě výškové kóty, od podlahy k podhledu a od podhledu ke
// stropu. Čára, kterou program sám položil, jde za ostrůvkem; posunutou rukou nechá být.
import { ceilingSectionLine } from '../ceiling/section-line.ts';
import type { CeilingSolved } from '../ceiling/solve.ts';
import { BASE_LEVEL } from '../ceiling/types.ts';
import { sectionAnnotationLayer } from '../commands/section/annotation-layer.ts';
import { formatDimension } from '../dimension/format.ts';
import { dimensionLookIn } from '../dimension/look.ts';
import { textWidth } from '../drawing/text-width.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import type { SectionDimension, SectionDimRef } from '../section-dim/types.ts';
import { annotationFacts } from '../section/facts.ts';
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
    max: { x: Math.max(...us) + RIGHT, y: s.top + OVER },
  };
}

export type AutoDim = Pick<SectionDimension, 'orientation' | 'a' | 'b' | 'offset' | 'textShift'>;

/** Mezera mezi číslem a výškovou značkou stropu (mm papíru). */
const CLEAR = 0.5;

/** Číslo nízké mezery pod stropem se posune dolů, ať nekryje výškovou značku stropu nad ním (ZN2812-4). */
function belowMark(m: Model, section: Section, height: number): Pick<AutoDim, 'textShift'> {
  const { set } = dimensionLookIn(
    m.display,
    section,
    annotationFacts('', 'dimension', { kind: 'sectionDim' }),
  );
  const number = textWidth(formatDimension(height, set), set.textHeight) / 2 + CLEAR;
  const over = number * section.scale - height / 2;
  return over > 0 ? { textShift: -over } : {};
}

/**
 * Výškové kóty řezu podle podhledu, kterým vede. V podkroví žádné: vlevo od stěny je střecha a výšky ukazují míry
 * podkroví (ceiling/attic-dims.ts) se značkou podhledu.
 */
export function sectionAutoDims(m: Model, section: Section, storeyId: Id): AutoDim[] {
  const s = mainCeiling(m, storeyId);
  if (!s || s.slopes.length) return [];
  const ref = (level: string): SectionDimRef => ({ kind: 'ceiling', ceilingId: s.ceiling.id, level });
  const height = s.top - (s.levels.find((l) => l.id === BASE_LEVEL)?.bottom ?? s.top);
  const offset = sectionCrop(s, section).min.x + LINE * section.scale;
  return [
    { orientation: 'vertical', a: ref(FLOOR), b: ref(BASE_LEVEL), offset },
    {
      ...{ orientation: 'vertical', a: ref(BASE_LEVEL), b: ref(STRUCTURE), offset },
      ...belowMark(m, section, height),
    },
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
    const { textShift: shift = 0, ...rest } = d;
    const kept = Math.abs(shift - (a.textShift ?? 0)) > 0.5 ? shift : (b.textShift ?? 0);
    if (Math.abs(offset - d.offset) < 1e-6 && Math.abs(kept - shift) < 1e-6 && refsOf(b) === refsOf(d))
      return [];
    return [{ ...rest, a: b.a, b: b.b, offset, ...(kept && { textShift: kept }) }];
  });
  if (!moved.length) return m;
  return { ...m, sectionDims: { ...m.sectionDims, ...Object.fromEntries(moved.map((d) => [d.id, d])) } };
}

/** Rovný podhled se změnil na podkroví: kóty na místě od programu zmizí. Zpátky na rovný se zase založí. */
function switchDims(
  m: Model,
  section: Section,
  [was, now]: readonly [readonly AutoDim[], readonly AutoDim[]],
  newId: IdGenerator,
): Model {
  const own = Object.values(m.sectionDims).filter((d) => d.sectionId === section.id);
  if (!was.length && now.length)
    return own.some((d) => d.a.kind === 'ceiling') ? m : addDims(m, section, now, newId);
  if (now.length) return m;
  const auto = (d: SectionDimension) =>
    was.some((x) => refsOf(x) === refsOf(d) && Math.abs(x.offset - d.offset) < 0.5);
  const gone = own.filter((d) => !d.locked && auto(d)).map((d) => d.id);
  return gone.length ? { ...m, sectionDims: omitIds(m.sectionDims, gone) } : m;
}

const sameLine = (a: readonly Vec2[], b: readonly Vec2[]) =>
  a.length === b.length && a.every((p, i) => dist(p, b[i] as Vec2) < 1);

/** Řez výkresu za podhledem: čára, dokud na ni uživatel nesáhl, a kóty. */
export function followMainSection(
  b: Model,
  m: Model,
  sectionId: Id,
  storeyId: Id,
  newId: IdGenerator,
): Model {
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
  const dims = [sectionAutoDims(b, was, storeyId), sectionAutoDims(out, next, storeyId)] as const;
  return switchDims(moveDims(out, sectionId, ...dims), next, dims, newId);
}
