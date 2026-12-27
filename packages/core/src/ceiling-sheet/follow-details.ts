// Detaily kaslíků (P6): každý použitý tvar má jeden řez 1 : 10 s kótami. Nový kaslík dostane detail sám, zrušený ho ztratí i
// z listu; detail, který uživatel smazal, se nevrátí.
import { newSection } from '../commands/section/shape.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putView } from '../model/update.ts';
import { removePieceViews } from '../piece-drawing/remove.ts';
import type { Section } from '../section/types.ts';
import type { View } from '../view/types.ts';
import { boxRuns, detailShape, shapeOf, type DetailShape } from './detail-shape.ts';
import { addDims, moveDims, type AutoDim } from './main-section.ts';

export const DETAIL_SCALE = 10;
/** Jen průřez kaslíku, stěna za ním na detail nepatří (mm za rovinou). */
const DEPTH = 1;
/** Kóty detailu: šířka pod kaslíkem, výšky v místnosti před hranou, u stěny v kaslíku (mm skutečné). */
const DIM = { below: 90, lip: 55, height: 120, inside: 40 } as const;

/** Detaily pohledu v pořadí značek. */
export const detailsOf = (m: Model, viewId: Id): Section[] =>
  Object.values(m.sections).filter((s) => s.ceilingDetail?.viewId === viewId);

/** Další volná značka D1, D2…; detaily všech pohledů mají jednu řadu. */
function nextDetailMark(m: Model): string {
  const used = new Set(Object.values(m.sections).map((s) => s.mark));
  for (let i = 1; ; i++) if (!used.has(`D${i}`)) return `D${i}`;
}

function detailDims(sectionId: Id, d: DetailShape): AutoDim[] {
  const side = (at: 'edge' | 'back') => ({ kind: 'side' as const, elementId: sectionId, side: at });
  const level = (at: 'low' | 'lip' | 'high') => ({ kind: 'ceilingDetail' as const, sectionId, at });
  const out = Math.sign(d.edge - d.back) || 1;
  const u = (by: number) => d.edge + out * by;
  return [
    { orientation: 'horizontal', a: side('edge'), b: side('back'), offset: d.low - DIM.below },
    ...(d.lip <= d.low
      ? []
      : [{ orientation: 'vertical' as const, a: level('low'), b: level('lip'), offset: u(DIM.lip) }]),
    {
      orientation: 'vertical',
      a: level('low'),
      b: level('high'),
      offset: d.wall ? u(-DIM.inside) : u(DIM.height),
    },
  ];
}

function create(m: Model, view: View, typeId: Id, d: DetailShape, newId: IdGenerator): Model {
  const id = newId();
  const base = newSection(m, id, 'section', {
    ...{ points: [...d.points], range: d.range, scale: DETAIL_SCALE, depth: DEPTH, styleId: view.styleId },
    ...{ mark: nextDetailMark(m), name: m.ceilingEdgeTypes[typeId]?.name ?? 'Kaslík' },
  });
  const s: Section = { ...base, local: { detail: 'fine' }, ceilingDetail: { viewId: view.id, typeId } };
  return addDims({ ...m, sections: { ...m.sections, [id]: s } }, s, detailDims(id, d), newId);
}

/** Detail na nové čáře; přejmenovaný tvar přejmenuje i detail. */
function update(b: Model | null, m: Model, s: Section, d: DetailShape): Model {
  const typeId = s.ceilingDetail?.typeId ?? '';
  const [old, now] = [b?.ceilingEdgeTypes[typeId]?.name, m.ceilingEdgeTypes[typeId]?.name];
  const next: Section = {
    ...s,
    ...{ points: d.points, range: d.range },
    ...(old === s.name && now && { name: now }),
  };
  if (JSON.stringify(next) === JSON.stringify(s)) return m;
  const out = { ...m, sections: { ...m.sections, [s.id]: next } };
  const was = b?.sections[s.id]?.ceilingDetail && detailShape(b, b.sections[s.id]!.ceilingDetail!); // eslint-disable-line @typescript-eslint/no-non-null-assertion
  return was ? moveDims(out, s.id, detailDims(s.id, was), detailDims(s.id, d)) : out;
}

/** Srovná detaily pohledu; `b` = model před příkazem (null = první založení). */
export function followDetails(b: Model | null, after: Model, viewId: Id, newId: IdGenerator): Model {
  const view = after.views[viewId];
  const state = view?.ceilingSheet;
  if (!view || !state) return after;
  const runs = boxRuns(after, view.storeyId);
  const known = new Set(state.details);
  let m = after;
  for (const s of detailsOf(after, viewId)) {
    const typeId = s.ceilingDetail?.typeId ?? '';
    const run = runs.get(typeId);
    if (run) m = update(b, m, s, shapeOf(run));
    else {
      m = removePieceViews(m, [s.id]);
      known.delete(typeId);
    }
  }
  const have = new Set(detailsOf(m, viewId).map((s) => s.ceilingDetail?.typeId));
  for (const [typeId, run] of runs) {
    if (!have.has(typeId) && !known.has(typeId)) m = create(m, view, typeId, shapeOf(run), newId);
    known.add(typeId);
  }
  const details = [...known];
  if (details.join() === state.details.join()) return m;
  return putView(m, { ...view, ceilingSheet: { ...state, details } });
}
