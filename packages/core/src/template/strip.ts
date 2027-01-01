// Model šablony z projektu (návrh šablon a pohledů 4.1): nastavení zobrazení, typy, skladby, materiály, šrafy,
// kombinace a pohledy zůstanou; prvky, vztahy mezi nimi a údaje klienta a stavby (i georeference) se odeberou. Co je prvek,
// neříká ruční seznam: vše, co není definice (rules/parts.ts), je prvek – nová část modelu se zařadí sama.
import { definitionDrafts } from '../drafting/definition-draft.ts';
import type { Id } from '../ids/index.ts';
import type { RecordPart } from '../integrity/names.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import type { Model, Storey } from '../model/types.ts';
import { withoutClientInfo } from '../project-info/standard.ts';
import { DEFINITION_PARTS } from '../rules/parts.ts';
import { filterFor, withoutView } from '../schedule/filter-scope.ts';
import { sheetName } from '../sheet/fields.ts';
import type { Sheet } from '../sheet/types.ts';
import { keepInFolders } from '../view-folder/edit.ts';
import { viewRefKey, viewsInList } from '../view-folder/folders.ts';
import type { View } from '../view/types.ts';
import type { View3d } from '../view-3d/types.ts';
import { DEFAULT_TEMPLATE_PARTS, TEMPLATE_PROJECT_NAME, type TemplateParts } from './types.ts';

/**
 * Definice, které přesto patří prvkům: napojení stěn, sestavy nábytku, rozvinuté pohledy místností, výkresy kusů
 * a výkresy (kreslí pohledy projektu; na přání jdou prázdné). Složky výkresů v šabloně zůstanou (struktura
 * dokumentace kanceláře).
 */
const ELEMENT_BOUND: readonly RecordPart[] = [
  'relations',
  'furnitureAssemblies',
  'roomElevations',
  'sheets',
  'pieceDrawings',
];

/** Části modelu, které šablona bez prvků vyprázdní. */
export const TEMPLATE_ELEMENT_PARTS: readonly RecordPart[] = RECORD_PARTS.filter(
  (p) => !(DEFINITION_PARTS as readonly string[]).includes(p) || ELEMENT_BOUND.includes(p),
);

const EMPTY_GEOREF = { sjtskY: 0, sjtskX: 0, rotationDeg: 0, elevationBpv: 0 } as const;

/** Pohled bez odkazů na prvky (skryté prvky a čáry, přepisy prvků, dočasné skrytí, výkres podhledů, čísla parcel). */
export function cleanView<T extends View | View3d>(v: T): T {
  const { hiddenElements: _h, temporary: _t, ...rest } = v;
  const { ceilingSheet: _c, hiddenLines: _l, ...own } = rest as Partial<View>;
  const sitePlan = own.sitePlan && { ...own.sitePlan, numbers: {} };
  return { ...own, elementOverrides: {}, ...(sitePlan && { sitePlan }) } as T;
}

/** Podlaží nejblíž ±0,000 (při vypnuté části „podlaží“ zůstane jen ono). */
function groundStorey(storeys: readonly Storey[]): Storey | undefined {
  return [...storeys].sort((a, b) => Math.abs(a.elevation) - Math.abs(b.elevation))[0];
}

/** Na každém podlaží jen jeden pohled: pracovní okno, jinak první podle názvu. */
function onePerStorey(views: readonly View[]): View[] {
  const out = new Map<Id, View>();
  const sorted = [...views].sort((a, b) => Number(a.saved) - Number(b.saved) || a.name.localeCompare(b.name));
  for (const v of sorted) if (!out.has(v.storeyId)) out.set(v.storeyId, v);
  return [...out.values()];
}

function keepStoreys(m: Model, parts: TemplateParts): Set<Id> {
  const all = Object.values(m.storeys);
  if (parts.storeys || parts.elements) return new Set(all.map((s) => s.id));
  const g = groundStorey(all);
  return new Set(g ? [g.id] : []);
}

/** Prázdný výkres do šablony: bez kreseb a údajů vydání; automatický název podle první kresby se zapíše. */
function emptySheet(m: Model, s: Sheet): Sheet {
  const name = s.name ?? (s.drawings.length ? sheetName(m, s) : undefined);
  return { ...s, ...(name && { name }), data: {}, drawings: [] };
}

const byId = <T extends { id: Id }>(items: readonly T[]) => Object.fromEntries(items.map((x) => [x.id, x]));

/** Model šablony; `parts` podle tabulky 4.1 (výchozí: podlaží a pohledy ano, prvky ne). */
export function templateModel(model: Model, parts: TemplateParts = DEFAULT_TEMPLATE_PARTS): Model {
  const storeyIds = keepStoreys(model, parts);
  const storeys = Object.values(model.storeys).filter((s) => storeyIds.has(s.id));
  const buildingIds = new Set(storeys.map((s) => s.buildingId));
  let views = Object.values(model.views).filter((v) => storeyIds.has(v.storeyId));
  if (!parts.views) views = onePerStorey(views);
  // 3D pohled výkresu kusu patří kusu, ten v šabloně bez prvků není.
  const own3d = Object.values(model.views3d).filter((v) => parts.elements || !v.piece);
  const views3d = own3d.map((v) => {
    const ids = v.storeyIds?.filter((id) => storeyIds.has(id)) ?? null;
    return { ...v, storeyIds: ids && ids.length ? ids : null };
  });
  const viewIds = new Set(views.map((v) => v.id));
  const schedules = Object.values(model.schedules).map((s) => ({
    ...s,
    filter: parts.elements ? withoutView(s.filter, viewIds) : filterFor(s.filter, (id) => storeyIds.has(id)),
  }));
  const { templateRef: _ref, ...project } = withoutClientInfo(model).project;
  // Terén patří k poloze stavby (S-JTSK), a tu šablona nemá – do šablony nejde nikdy.
  const { site: _site, setHidden, ...own } = model;
  // Prvky skryté sadou patří k prvkům tohoto projektu: bez nich do šablony nejdou.
  const rest = { ...own, ...(parts.elements && setHidden && { setHidden }) };
  const out: Record<string, unknown> = {
    ...rest,
    project: { ...project, name: TEMPLATE_PROJECT_NAME, georef: EMPTY_GEOREF },
    buildings: byId(Object.values(model.buildings).filter((b) => buildingIds.has(b.id))),
    storeys: byId(storeys),
    views: byId(parts.elements ? views : views.map(cleanView)),
    views3d: byId(parts.elements ? views3d : views3d.map(cleanView)),
    schedules: parts.elements && parts.views ? model.schedules : byId(schedules),
  };
  if (!parts.elements) {
    for (const p of TEMPLATE_ELEMENT_PARTS) out[p] = {};
    if (parts.sheets) out['sheets'] = byId(Object.values(model.sheets).map((s) => emptySheet(model, s)));
    // Kresba značek 2D a vlastních razítek patří k nim (RD-5); kresba podlaží a výkresů do šablony nejde.
    out['drafts'] = definitionDrafts(model);
    out['elevationsAround'] = { ...model.elevationsAround, removed: [] };
  }
  const done = out as unknown as Model;
  // Složky pohledů zůstanou i prázdné (struktura kanceláře), jen bez pohledů, které v šabloně nejsou.
  const keys = new Set(viewsInList(done).map(viewRefKey));
  return keepInFolders(done, (key) => keys.has(key));
}
