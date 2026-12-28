// Výkres podhledů na list (návrh podhledů, P6): jeden příkaz založí půdorys, řez, detaily kaslíků, legendu a výpis na listu s
// razítkem. Existující výkres pohledu vrátí a nezaloží druhý.
import { ceilingSectionLine, sectionThrough } from '../../ceiling/section-line.ts';
import { detailsOf, followDetails } from '../../ceiling-sheet/follow-details.ts';
import { followPlanDims } from '../../ceiling-sheet/follow-dims.ts';
import { drawingOf, placedAt } from '../../ceiling-sheet/follow.ts';
import { sheetLayout, type SheetLayout } from '../../ceiling-sheet/layout.ts';
import { addDims, MARK_OVER, sectionAutoDims } from '../../ceiling-sheet/main-section.ts';
import { mainCeiling } from '../../ceiling-sheet/plan-pairs.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { SCHEDULE_SOURCE_DEFS } from '../../schedule/compute.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../../schedule/types.ts';
import type { Section } from '../../section/types.ts';
import { folderPreset } from '../../sheet/folders.ts';
import type { Sheet, SheetFormat, SheetSource } from '../../sheet/types.ts';
import { withItems, type ItemPatches } from '../../style/items/store.ts';
import type { View } from '../../view/types.ts';
import { viewOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { newSection } from '../section/shape.ts';
import { putSheet } from '../sheet/common.ts';
import { newSheet } from '../sheet/sheet.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';

const SCALE = 50;
/** Papíry a měřítka od předlohy (A3, 1 : 50) k největším; první, na který se všechno vejde, vyhraje. */
const TRIES: readonly { readonly scale: number; readonly formats: readonly string[] }[] = [
  { scale: SCALE, formats: ['A3', 'A2', 'A1'] },
  { scale: 100, formats: ['A2', 'A1', 'A0'] },
];

/** Popisky oken a dveří na výkres podhledů nepatří; v nastavení pohledu jdou zapnout. */
const NO_TAGS: ItemPatches = {
  'window.tag': { visible: false },
  'door.tag': { visible: false },
  'door.label': { visible: false },
};

/** Kóta nejvyššího bodu stavby k podhledu nepatří; platí jen pro řez založený výkresem. */
const NO_TOP: ItemPatches = { 'levelDim.top': { visible: false } };

const onSheet = (m: Model, id: Id) =>
  Object.values(m.sheets).some((s) => s.drawings.some((d) => d.source.id === id));

/** Řez podhledem: ten, který jím už vede a na jiném listu nemá jiné měřítko, jinak nový. */
function withSection(m: Model, view: View, scale: number, newId: IdGenerator): { m: Model; s: Section } {
  const c = mainCeiling(m, view.storeyId) ?? fail('invalid', 'Na podlaží není podhled s plochou');
  const own = sectionThrough(m, c);
  const usable = own && (own.scale === scale || !onSheet(m, own.id)) ? { ...own, scale } : null;
  const points = ceilingSectionLine(c, undefined, MARK_OVER * scale);
  const fresh = () => newSection(m, newId(), 'section', { points, scale, styleId: view.styleId });
  const bare = (s: Section): Section => ({ ...s, local: withItems(s.local, NO_TOP) });
  const s = usable ?? bare(fresh());
  const base = { ...m, sections: { ...m.sections, [s.id]: s } };
  const dims = sectionAutoDims(base, s, view.storeyId);
  const has = Object.values(m.sectionDims).some((d) => d.sectionId === s.id && d.a.kind === 'ceiling');
  return { m: has ? base : addDims(base, s, dims, newId), s };
}

const TABLES = [
  { source: 'ceiling-legend', name: 'Legenda', fields: ['label'] },
  { source: 'ceilings', name: 'Výpis podhledů', fields: ['mark', 'text', 'size', 'amount'] },
] as const;

/** Legenda a výpis pohledu: už založené, nebo nové. */
function withTables(m: Model, view: View, newId: IdGenerator): { m: Model; ids: Id[] } {
  const defs = TABLES.map((t): ScheduleDef => {
    const own = Object.values(m.schedules).find((d) => d.source === t.source && d.filter.viewId === view.id);
    return (
      own ?? {
        ...{ id: newId(), name: t.name, source: t.source, fields: t.fields, groupBy: [], itemize: true },
        ...{
          sortBy: 'order',
          filter: { ...DEFAULT_FILTER, viewId: view.id },
          minOpeningArea: SCHEDULE_SOURCE_DEFS[t.source].defaultMinOpening ?? 0,
        },
      }
    );
  });
  const schedules = { ...m.schedules, ...Object.fromEntries(defs.map((d) => [d.id, d])) };
  return { m: { ...m, schedules }, ids: defs.map((d) => d.id) };
}

interface Draft {
  readonly m: Model;
  readonly view: View;
  readonly sheet: Sheet;
}

/** Všechno, co na list patří, v měřítku `scale`; formát a místa ještě ne. */
function drafted(model: Model, viewId: Id, scale: number, newId: IdGenerator): Draft {
  const was = viewOf(model, viewId);
  const sheetId = newId();
  const state = { dims: [], details: [], ...was.ceilingSheet, sheetId };
  const local = was.ceilingSheet ? was.local : (withItems(was.local, NO_TAGS) as View['local']);
  const first = putView(model, { ...was, local, scale, ceilingSheet: state });
  const cut = withSection(first, viewOf(first, viewId), scale, newId);
  const linked = putView(cut.m, {
    ...viewOf(cut.m, viewId),
    ceilingSheet: { ...state, sectionId: cut.s.id },
  });
  const detailed = followDetails(null, linked, viewId, newId);
  const tables = withTables(followPlanDims(null, detailed, viewId, newId), was, newId);
  const m = tables.m;
  const prefix = folderPreset('architektura')?.prefix;
  const folder = Object.values(m.sheetFolders).find((f) => f.prefix === prefix);
  const sources: SheetSource[] = [
    { kind: 'view', id: viewId },
    { kind: 'section', id: cut.s.id },
    ...detailsOf(m, viewId).map((s) => ({ kind: 'section' as const, id: s.id })),
    ...tables.ids.map((id) => ({ kind: 'schedule' as const, id })),
  ];
  const sheet = newSheet(m, sheetId, folder?.id ?? null, undefined, was.name);
  const drawings = sources.map((x) => drawingOf(m, x, newId()));
  return { m, view: viewOf(m, viewId), sheet: { ...sheet, drawings } };
}

interface Chosen extends Draft {
  readonly layout: SheetLayout;
  readonly scale: number;
}

/** První papír a měřítko, na které se všechno vejde; jinak největší. */
function chosen(model: Model, viewId: Id, newId: IdGenerator): Chosen {
  let last: Chosen | null = null;
  for (const { scale, formats } of TRIES) {
    const d = drafted(model, viewId, scale, newId);
    for (const key of formats) {
      const format: SheetFormat = { key, landscape: true };
      const sheet = { ...d.sheet, format };
      last = { ...d, sheet, scale, layout: sheetLayout(d.m, d.view, sheet) };
      if (last.layout.fits) return last;
    }
  }
  return last as Chosen;
}

/** Hláška, když výkres není A3 v měřítku 1 : 50, nebo se celý nevešel. */
function noteOf({ sheet, scale, layout }: Chosen): string | null {
  const paper = `${sheet.format.key}, půdorys 1 : ${scale}`;
  if (!layout.fits) return `Výkres se nevejde ani na ${paper} – kresby se kryjí, rozdělte je na dva listy.`;
  if (sheet.format.key === 'A3' && scale === SCALE) return null;
  return `Na A3 v měřítku 1 : ${SCALE} se výkres nevejde, proto je list ${paper}.`;
}

export const ceilingCreateSheet = defineCommand<{ viewId: Id }>({
  name: 'ceiling.createSheet',
  label: 'Výkres podhledů na list',
  description:
    'Založí z pohledu na strop výkres podhledů: list A3 s razítkem, půdorys 1 : 50 s kótami úrovní, odstupů a kaslíků, ' +
    'řez s výškami, detaily použitých kaslíků 1 : 10, legendu a výpis. Když se nevejde, zvolí větší papír nebo měřítko a ' +
    'řekne to (notes). Výkres jde dál za podhledem. Má-li pohled výkres, nezaloží druhý: created je pak prázdné a list ' +
    'vrátí dotaz ceiling.sheet. Jeden krok Zpět.',
  group: GROUP,
  params: S.object({ viewId: { ...S.id, description: 'pohled na strop (view.list, kind ceiling)' } }, [
    'viewId',
  ]),
  examples: [{ viewId: 'VIEW_ID' }],
  run(model, p, ctx) {
    const view = viewOf(model, p.viewId);
    if (view.kind !== 'ceiling') fail('invalid', 'Výkres podhledů se zakládá z pohledu na strop');
    if (model.sheets[view.ceilingSheet?.sheetId ?? '']) return { model, created: [] };
    const c = chosen(model, view.id, ctx.newId);
    const drawings = c.sheet.drawings.map((d) => {
      const spot = c.layout.spots.get(d.id);
      return spot ? placedAt(c.m, d, spot) : d;
    });
    const note = noteOf(c);
    return {
      model: putSheet(c.m, { ...c.sheet, drawings }),
      created: [c.sheet.id],
      ...(note && { notes: [note] }),
    };
  },
});
