// Výkres podhledů po každém příkazu (P6, základ 4): kóty, řez, detaily i místa kreseb jdou za podhledem. Kresba na místě,
// kam ji dal program, se přerovná; posunutá rukou zůstane, jen její výřez jde s podhledem.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds, putDimensions, putView, removeDimensions } from '../model/update.ts';
import { pruneOutlineDimensions } from '../dimension/outline-ref.ts';
import { removePieceViews } from '../piece-drawing/remove.ts';
import type { Sheet, SheetDrawing } from '../sheet/types.ts';
import { drawingRect } from '../sheet/layout.ts';
import { aboveY } from '../sheet/title.ts';
import { lostCeilingRef } from './refs.ts';
import { detailsOf, followDetails } from './follow-details.ts';
import { followPlanDims } from './follow-dims.ts';
import { mainSectionOf, sheetLayout, type SheetLayout, type Spot } from './layout.ts';
import { followMainSection } from './main-section.ts';

/** Na čem výkres závisí; bez změny se nepočítá nic. */
const PARTS = [
  ...['ceilings', 'ceilingTypes', 'ceilingEdgeTypes', 'elements', 'relations', 'rooms', 'storeys'],
  ...['openings', 'slabTypes', 'wallTypes', 'profiles', 'views', 'sections', 'schedules', 'dimensions'],
  ...['display', 'titleBlocks', 'sheets', 'electroElements', 'electroTypes'],
] as readonly (keyof Model)[];

/** Titulek půdorysu říká, co kresba je (předloha „Půdorys podhledů“). */
const PLAN_TITLE = '{Číslo kresby}  PŮDORYS – {Název pohledu}  {Měřítko}';
/** Titulek detailu nese jeho značku místo čísla kresby. */
const DETAIL_TITLE = (mark: string) => `${mark}  {Název pohledu}  {Měřítko}`;

const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
const sameCrop = (a: SheetDrawing['crop'], b: SheetDrawing['crop']) =>
  a === b || (!!a && !!b && near(a.min, b.min) && near(a.max, b.max));

/** Titulek nad kresbou podle její nové výšky. */
function titled(m: Model, d: SheetDrawing): SheetDrawing {
  return d.source.kind === 'schedule'
    ? d
    : { ...d, titlePos: { x: 0, y: aboveY(drawingRect(m, d)), align: 'left' } };
}

/** Kresba na místě z rozvržení. */
export const placedAt = (m: Model, d: SheetDrawing, s: Spot): SheetDrawing => titled(m, { ...d, ...s });

/** Nová kresba výkresu; místo jí dá rozvržení. */
export const drawingOf = (m: Model, source: SheetDrawing['source'], id: Id): SheetDrawing => {
  const s = m.sections[source.id];
  const nowhere = { anchor: { x: 0, y: 0 }, at: { x: 0, y: 0 } };
  return {
    id,
    source,
    ...nowhere,
    ...(s?.ceilingDetail && { title: DETAIL_TITLE(s.mark) }),
    ...(source.kind === 'view' && { title: PLAN_TITLE }),
  };
};

function moved(m: Model, d: SheetDrawing, was: Spot | undefined, now: Spot): SheetDrawing {
  if (!was) return d;
  const stays = !near(d.at, was.at) || !near(d.anchor, was.anchor);
  if (!sameCrop(d.crop, was.crop) || d.rotation) return d;
  const next = stays ? { ...d, ...(now.crop && { crop: now.crop }) } : { ...d, ...now };
  if (sameCrop(next.crop, d.crop) && near(next.at, d.at) && near(next.anchor, d.anchor)) return d;
  const auto = d.titlePos && Math.abs(d.titlePos.y - aboveY(drawingRect(m, d))) < 0.6;
  return auto ? titled(m, next) : next;
}

/** List: přibylé detaily a nová místa kreseb. */
function followSheet(b: Model, m: Model, viewId: Id, sheet: Sheet, newId: IdGenerator): Sheet {
  const [view, oldView, oldSheet] = [m.views[viewId], b.views[viewId], b.sheets[sheet.id]];
  if (!view) return sheet;
  const fresh = detailsOf(m, viewId)
    .filter((s) => !b.sections[s.id])
    .map((s) => drawingOf(m, { kind: 'section', id: s.id }, newId()));
  const all = fresh.length ? { ...sheet, drawings: [...sheet.drawings, ...fresh] } : sheet;
  const now = sheetLayout(m, view, all);
  const was: SheetLayout | null = oldView && oldSheet ? sheetLayout(b, oldView, oldSheet) : null;
  const isNew = new Set(fresh.map((d) => d.id));
  const drawings = all.drawings.map((d) => {
    const spot = now.spots.get(d.id);
    if (!spot) return d;
    return isNew.has(d.id) ? placedAt(m, d, spot) : moved(m, d, was?.spots.get(d.id), spot);
  });
  return drawings.every((d, i) => d === sheet.drawings[i]) && !fresh.length ? sheet : { ...all, drawings };
}

function followView(b: Model, after: Model, viewId: Id, newId: IdGenerator, notes?: string[]): Model {
  const sheetId = after.views[viewId]?.ceilingSheet?.sheetId ?? '';
  const storeyId = after.views[viewId]?.storeyId ?? '';
  let m = after;
  const main = after.sheets[sheetId] && mainSectionOf(after, after.sheets[sheetId])?.source.id;
  if (main) m = followMainSection(b, m, main, storeyId, newId);
  m = followDetails(b, m, viewId, newId);
  m = followPlanDims(b, m, viewId, newId);
  const sheet = m.sheets[sheetId];
  if (!sheet) return m;
  const next = followSheet(b, m, viewId, sheet, newId);
  if (next === sheet) return m;
  const out = { ...m, sheets: { ...m.sheets, [next.id]: next } };
  const [v, old] = [out.views[viewId], b.views[viewId]];
  const fitted = old && b.sheets[sheetId] && sheetLayout(b, old, b.sheets[sheetId]).fits;
  if (v && fitted && !sheetLayout(out, v, next).fits)
    notes?.push('Výkres podhledů se na list už nevejde celý – zvolte větší formát, nebo kresby posuňte.');
  return out;
}

/** Kóty v řezech na úrovně a detaily, které už nejsou, zaniknou. */
function pruneRefs(m: Model): Model {
  const bad = <T>(rec: Readonly<Record<Id, T>>, lost: (x: T) => boolean) => {
    const ids = Object.keys(rec).filter((id) => lost(rec[id] as T));
    return ids.length ? omitIds(rec, ids) : rec;
  };
  const sectionDims = bad(m.sectionDims, (d) => lostCeilingRef(m, d.a) || lostCeilingRef(m, d.b));
  const levelDims = bad(m.levelDims, (d) => lostCeilingRef(m, d.ref));
  const planLevelDims = bad(m.planLevelDims, (d) => lostCeilingRef(m, d.ref));
  const same =
    sectionDims === m.sectionDims && levelDims === m.levelDims && planLevelDims === m.planLevelDims;
  return same ? m : { ...m, sectionDims, levelDims, planLevelDims };
}

/** Kóty smazaného pohledu převezme jiný výkres podhledů téhož podlaží; když žádný není, zaniknou. */
function withoutGone(b: Model, m: Model): Model {
  if (b.views === m.views) return m;
  let out = m;
  for (const v of Object.values(b.views)) {
    if (!v.ceilingSheet || m.views[v.id]) continue;
    const own = Object.values(out.dimensions).filter((d) => d.generatorId === v.id);
    const heir = Object.values(m.views).find((x) => x.ceilingSheet && x.storeyId === v.storeyId);
    if (own.length)
      out = heir
        ? putDimensions(
            out,
            own.map((d) => ({ ...d, generatorId: heir.id })),
          )
        : removeDimensions(
            out,
            own.map((d) => d.id),
          );
  }
  return out;
}

export function followCeilingSheets(b: Model, after: Model, newId: IdGenerator, notes?: string[]): Model {
  if (PARTS.every((k) => b[k] === after[k])) return after;
  const orphans = Object.values(after.sections).filter(
    (s) => s.ceilingDetail && !after.views[s.ceilingDetail.viewId],
  );
  let m = orphans.length ? removePieceViews(after, orphans.map((s) => s.id)) : after; // prettier-ignore
  m = withoutGone(b, m);
  for (const v of Object.values(m.views))
    // Výkres, který příkaz právě založil, je hotový.
    if (v.ceilingSheet && b.views[v.id]?.ceilingSheet?.sheetId === v.ceilingSheet.sheetId)
      m = followView(b, m, v.id, newId, notes);
  return b.ceilings === m.ceilings && b.ceilingEdgeTypes === m.ceilingEdgeTypes && b.sections === m.sections
    ? m
    : pruneOutlineDimensions(pruneRefs(withoutLostSection(m)), (r) => r.outline !== 'ceiling');
}

/** Smazaný řez výkresu: pohled na něj už neukazuje. */
function withoutLostSection(m: Model): Model {
  return Object.values(m.views).reduce((out, v) => {
    const { sectionId, ...rest } = v.ceilingSheet ?? {};
    return sectionId && !m.sections[sectionId]
      ? putView(out, { ...v, ceilingSheet: rest as typeof v.ceilingSheet } as typeof v)
      : out;
  }, m);
}
