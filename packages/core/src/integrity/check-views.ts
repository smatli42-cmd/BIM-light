// Celistvost – pohledy, řezy, výkazy a nastavení zobrazení: styl, filtr, vrstvy, podlaží; zbytkové odkazy
// na smazané prvky v seznamech skrytých prvků a přepisů (jen varování).
import { VIEW_PARTS } from '../view-folder/folders.ts';
import type { Id } from '../ids/index.ts';
import { PHASE_ALL } from '../view/effective.ts';
import type { Section } from '../section/types.ts';
import type { GraphicView, View, ViewLocalOverrides } from '../view/types.ts';
import { req } from './check-elements.ts';
import { DISPLAY_PARTS, type DisplayPart } from './names.ts';
import { each, who, type Owner, type Report } from './report.ts';

/** Místní úpravy pohledu: platné, nebo odložené u jiného stylu. */
function checkLocal(r: Report, o: Owner, at: string, l: ViewLocalOverrides | undefined): void {
  r.display(o, `${at}.overrideCombinationId`, 'overrideCombinations', l?.overrideCombinationId);
  for (const id of Object.keys(l?.layerStates ?? {})) r.display(o, `${at}.layerStates`, 'layers', id);
  l?.ruleIds?.forEach((id, i) => r.display(o, `${at}.ruleIds[${i}]`, 'rules', id));
}

/** Společná grafická část půdorysu, 3D pohledu a řezu. */
function checkGraphicView(r: Report, o: Owner, v: GraphicView, anyId: ReadonlySet<Id>): void {
  r.display(o, 'styleId', 'styles', req(v.styleId));
  r.display(
    o,
    'phaseFilterId',
    'overrideCombinations',
    v.phaseFilterId === PHASE_ALL ? null : v.phaseFilterId,
  );
  r.display(o, 'layerCombinationId', 'layerCombinations', v.layerCombinationId);
  checkLocal(r, o, 'local', v.local);
  for (const [styleId, local] of Object.entries(v.localByStyle ?? {})) {
    r.display(o, 'localByStyle', 'styles', styleId);
    checkLocal(r, o, `localByStyle.${styleId}`, local);
  }
  for (const id of Object.keys(v.elementOverrides ?? {})) r.stale(o, 'elementOverrides', id, anyId);
  r.ref(o, 'piece.drawingId', 'pieceDrawings', v.piece?.drawingId);
  for (const id of v.hiddenElements ?? []) r.stale(o, 'hiddenElements', id, anyId);
  for (const id of v.temporary?.elementIds ?? []) r.stale(o, 'temporary.elementIds', id, anyId);
}

/** Skryté čáry výkresu: prvek, kterému čára patří. */
const checkHiddenLines = (r: Report, o: Owner, v: View | Section, anyId: ReadonlySet<Id>) =>
  v.hiddenLines?.flatMap((l) => l.parts).forEach((p) => r.stale(o, 'hiddenLines', p.elementId, anyId));

function eachDisplay<T>(r: Report, part: DisplayPart, check: (rec: T, o: Owner) => void): void {
  const recs = (r.model.display as unknown as Record<string, Record<Id, T>>)[part] ?? {};
  for (const [id, rec] of Object.entries(recs)) {
    const o: Owner = { part: `display.${part}`, id, label: DISPLAY_PARTS[part][0] };
    try {
      check(rec, o);
    } catch {
      r.add('malformed', o, '', `${who(o)}: záznam má poškozený tvar`);
    }
  }
}

function checkDisplay(r: Report): void {
  eachDisplay<{ parentId?: Id | null }>(r, 'layers', (l, o) =>
    r.display(o, 'parentId', 'layers', l.parentId),
  );
  eachDisplay<{ states: Record<Id, unknown> }>(r, 'layerCombinations', (c, o) => {
    for (const id of Object.keys(c.states)) r.display(o, 'states', 'layers', id);
  });
  eachDisplay<{ ruleIds: readonly Id[] }>(r, 'overrideCombinations', (c, o) =>
    c.ruleIds.forEach((id, i) => r.display(o, `ruleIds[${i}]`, 'rules', id)),
  );
  eachDisplay<{
    layerCombinationId: Id;
    overrideCombinationId: Id;
    defaultAnnotationLayerId: Id;
    sectionAnnotationLayerId?: Id;
    phaseFilterId?: Id | null;
  }>(r, 'styles', (s, o) => {
    r.display(o, 'sectionAnnotationLayerId', 'layers', s.sectionAnnotationLayerId);
    r.display(o, 'phaseFilterId', 'overrideCombinations', s.phaseFilterId);
    r.display(o, 'layerCombinationId', 'layerCombinations', req(s.layerCombinationId));
    r.display(o, 'overrideCombinationId', 'overrideCombinations', req(s.overrideCombinationId));
    r.display(o, 'defaultAnnotationLayerId', 'layers', req(s.defaultAnnotationLayerId));
  });
}

export function checkViews(r: Report, anyId: ReadonlySet<Id>): void {
  each(r, 'views', (v, o) => {
    r.ref(o, 'storeyId', 'storeys', req(v.storeyId));
    r.display(o, 'activeAnnotationLayerId', 'layers', v.activeAnnotationLayerId);
    checkGraphicView(r, o, v, anyId);
    checkHiddenLines(r, o, v, anyId);
  });
  each(r, 'views3d', (v, o) => {
    v.storeyIds?.forEach((id, i) => r.ref(o, `storeyIds[${i}]`, 'storeys', id));
    checkGraphicView(r, o, v, anyId);
  });
  each(r, 'sections', (s, o) => {
    r.ref(o, 'presetId', 'sectionPresets', s.presetId);
    r.display(o, 'annotationLayerId', 'layers', req(s.annotationLayerId));
    checkGraphicView(r, o, s, anyId);
    checkHiddenLines(r, o, s, anyId);
  });
  each(r, 'roomElevations', (e, o) => {
    r.ref(o, 'roomId', 'rooms', req(e.roomId));
    checkGraphicView(r, o, e, anyId);
  });
  each(r, 'schedules', (s, o) => {
    s.filter.storeyIds.forEach((id, i) => r.ref(o, `filter.storeyIds[${i}]`, 'storeys', id));
    r.ref(o, 'filter.viewId', 'views', s.filter.viewId);
  });
  each(r, 'viewFolders', (f, o) =>
    f.items.forEach((x, i) => r.ref(o, `items[${i}].id`, VIEW_PARTS[x.kind], req(x.id))),
  );
  each(r, 'pieceDrawings', (d, o) => {
    const furniture = ['cabinets', 'items', 'worktops'] as const;
    r.ref(o, 'targetId', [...furniture, 'furnitureAssemblies'], req(d.targetId));
    d.parts?.forEach((p, i) => r.ref(o, `parts[${i}].id`, furniture, req(p.id)));
  });
  checkDisplay(r);
}
