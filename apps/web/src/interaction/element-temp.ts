// Dočasné kóty prvků na obrazovce (standard ručního kreslení 2.6): výběr, tažení i náhled při vkládání. Odstupy počítá
// jádro (element-dims), vzhled a místo čísla jsou stejné jako u nábytku (gap-view).
import {
  dimElement,
  dimElementStorey,
  draftGrips,
  drainOutline,
  electroSymbolDisc,
  elementGaps,
  findBeam,
  gapAllowsZero,
  isSelectable,
  type DimElement,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import { boxOf, gapViews, sideOf } from './gap-view.ts';
import type { ScreenRect } from './screen.ts';
import type { TempDimView } from './temp-view.ts';
import { dormerGeo, dormerGripPoints } from './tools/select/dormer-modes.ts';
import { railingEnds } from './tools/select/railing-ops.ts';
import { stairGripPoints } from './tools/select/stair-grips.ts';

function gripPoints(m: Model, { kind, id }: DimElement): readonly Vec2[] {
  if (kind === 'stair') return stairGripPoints(m, id);
  if (kind === 'railing') return railingEnds(m, id);
  if (kind === 'draft') return m.drafts[id] ? draftGrips(m.drafts[id]) : [];
  const b = findBeam(m, id);
  const g = m.dormers[id] && dormerGeo(m, m.dormers[id]);
  return b ? [b.start, b.end] : g ? dormerGripPoints(g) : [];
}

/** Druhy, které mají dočasné kóty jen u vybraného kusu, ne při vkládání (RK7, zařizovací předměty Z1). */
const SELECTED_ONLY: readonly DimElement['kind'][] = ['draft', 'symbol', 'roof', 'fixture'];

/** Druhy, které mají dočasné kóty zatím jen za přepínačem. */
const NEW_KINDS: ReadonlyMap<DimElement['kind'], () => boolean> = new Map([
  ['fixture', () => flag('zarizovaci-predmety')],
]);

/** Prvek s dočasnými kótami; druhy za přepínačem jen se zapnutým. */
function shownElement(m: Model, id: Id): DimElement | null {
  const e = dimElement(m, id);
  return e && NEW_KINDS.get(e.kind)?.() === false ? null : e;
}

const square = (q: Vec2, half: number): ScreenRect => ({
  x: q.x - half,
  y: q.y - half,
  w: 2 * half,
  h: 2 * half,
});

/** Značka prvku (elektro, vpusť) na obrazovce. */
function markBox(s: Session, m: Model, id: Id): ScreenRect[] {
  const el = m.electroElements[id];
  const disc = el && electroSymbolDisc(m, el, s.view);
  const ring = m.drains[id] ? drainOutline(m, m.drains[id], s.view.scale) : [];
  const r = disc?.radius ?? 0;
  const corners = disc ? [-r, r].map((d) => ({ x: disc.center.x + d, y: disc.center.y + d })) : ring;
  return corners.length ? [boxOf(corners.map((p) => s.viewport.toScreen(p)))] : [];
}

/** Úchopy a značka prvku – číslo kóty je nezakryje. */
const grips = (s: Session, m: Model, e: DimElement): ScreenRect[] => [
  ...gripPoints(m, e).map((p) => square(s.viewport.toScreen(p), 6)),
  ...markBox(s, m, e.id),
];

/** Kóty vybraného prvku; null = výběr není jeden prvek, který je má. */
export function elementTempViews(s: Session, model: Model): TempDimView[] | null {
  const ids = s.selection.ids();
  const picked = ids.length === 1 ? ids[0] : undefined;
  const e = picked ? shownElement(model, picked) : null;
  if (!picked || !e) return null;
  // Schodiště jde vybrat i z podlaží nad ním – tam jeho stěny a sousedé nejsou.
  if (dimElementStorey(model, e.id) !== s.storeyId || !isSelectable(s.model, s.view, picked)) return [];
  const gaps = elementGaps(model, e.id, s.model);
  const taken = grips(s, model, e);
  // Kóta od osy začíná uprostřed prvku: stisk tam bere prvek, ne čáru kóty.
  const body = [...taken, ...gaps.map((g) => square(s.viewport.toScreen(g.from), 8))];
  const el = model.electroElements[e.id];
  const disc = el && electroSymbolDisc(model, el, s.view);
  const center = disc ? s.viewport.toScreen(disc.center) : null;
  return gapViews(s, e.id, gaps, taken).map((v) => ({
    ...v,
    ...{ body, center },
    zero: gapAllowsZero(e.kind),
    edit: (value) => s.run('element.setDistance', { elementId: e.id, side: sideOf(v), value }),
  }));
}

/** Části modelu, kde leží prvky s dočasnými kótami; vikýř před svým otvorem. */
const PARTS = [
  'dormers',
  'stairs',
  'drains',
  'electroElements',
  'railings',
  'slabOpenings',
  'elements',
] as const;

/** Kóty prvku, který nástroj teprve vkládá (`preview` = model po příkazu nástroje). */
export function newElementTempViews(s: Session, preview: Model | null): TempDimView[] {
  if (!preview) return [];
  for (const part of PARTS) {
    if (preview[part] === s.model[part]) continue;
    const old: Readonly<Record<Id, unknown>> = s.model[part];
    const e = Object.keys(preview[part])
      .flatMap((x) => (old[x] ? [] : (dimElement(preview, x) ?? [])))
      .filter((x) => !SELECTED_ONLY.includes(x.kind))[0];
    if (e) return gapViews(s, 'new', elementGaps(preview, e.id, s.model), grips(s, preview, e));
  }
  return [];
}
