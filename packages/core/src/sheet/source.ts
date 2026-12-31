// Co kresba výkresu ukazuje (návrh výkresových listů 3.5): živý odkaz na pohled – název, měřítko a kresba se
// berou vždy z pohledu (Rozhodl Code 1, 3). Uložený pohled podlaží, řez / pohled (fasáda) a výkres místnosti
// (rozvinutý pohled, návrh výkresu interiéru 4.7), výkaz / legenda (tabulka, V3). Kresba se počítá jednou na
// model (mezipaměť podle modelu).
import type { Drawing } from '../drawing/primitives.ts';
import { fullDrawing } from '../line-hide/apply.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { envelope, type Box } from './envelope.ts';
import { drawScheduleTable } from './schedule-drawing.ts';
import { PLAN_ROLES } from '../terrain/drawing/look.ts';
import { cameraFrame, drawnView3d } from '../view-3d-drawing/source.ts';
import { sourceExists, sourceInfo } from './source-info.ts';
import type { ScheduleLayout, SheetSource, SheetSourceKind } from './types.ts';

export { envelope, type Box } from './envelope.ts';
export { scaleLabel, SOURCE_KIND_LABEL, sourceExists, sourceInfo, type SourceInfo } from './source-info.ts';

/** Druhy, které jádro kreslí hned; 3D pohled má vlastní mezipaměť a smí se dopočítávat (view-3d-drawing/source.ts). */
type DirectKind = Exclude<SheetSourceKind, 'view3d'>;

const build = (m: Model, kind: DirectKind, id: string, layout?: ScheduleLayout): Drawing => {
  if (kind === 'view') return drawView(m, id);
  if (kind === 'section') return drawSection(m, id);
  if (kind === 'schedule') return drawScheduleTable(m, id, layout) ?? { scale: 1, primitives: [] };
  return drawRoomElevation(m, id);
};
/** Klíč kresby: u výkazu i to, jak se láme a která jeho část na list patří. */
const drawKey = (kind: DirectKind, id: string, layout?: ScheduleLayout) =>
  layout ? `${kind}:${id}:${JSON.stringify(layout)}` : `${kind}:${id}`;
const memo = modelMemo(drawKey, build, 24);

/** Části modelu, které kresbu pohledu, řezu ani výkresu místnosti nemění (tabulku seznamu výkresů ano). */
const SHEET_PARTS: ReadonlySet<string> = new Set(['sheets', 'sheetFolders', 'titleBlocks']);
let lastDrawn: Model | null = null;

/**
 * Model, podle kterého se pamatuje kresba: umístění, posun ani ořez kresby na listu pohledy nemění, takže se
 * po nich znovu nekreslí (fronta-nalezu-2 DP-10). Porovnávají se jen části modelu na nejvyšší úrovni.
 */
function drawnModel(m: Model, kind: DirectKind): Model {
  if (kind === 'schedule') return m;
  const old = lastDrawn;
  if (old === m) return m;
  const keys = Object.keys(m) as (keyof Model)[];
  const same =
    old &&
    keys.length === Object.keys(old).length &&
    keys.every((k) => SHEET_PARTS.has(k) || old[k] === m[k]);
  if (same) return old;
  lastDrawn = m;
  return m;
}

/** Kresba pohledu v jeho souřadnicích (mm modelu); null = pohled chybí. */
export function sourceDrawing(m: Model, s: SheetSource): Drawing | null {
  if (s.kind === 'view3d') {
    const info = sourceInfo(m, s);
    return info && (drawnView3d(m, s.id).drawing ?? { scale: info.scale, primitives: [] });
  }
  return sourceExists(m, s) ? memo(drawnModel(m, s.kind), s.kind, s.id, s.layout) : null;
}

/** Čeká kresba na dopočítání (3D pohled ve webu)? Do té doby je vidět poslední hotová. */
export const sourcePending = (m: Model, s: SheetSource): boolean =>
  s.kind === 'view3d' && !drawnView3d(m, s.id).ready;

/** Kresbu se nepodařilo spočítat (3D pohled ve webu); vidět je poslední povedená. */
export const sourceFailed = (m: Model, s: SheetSource): boolean =>
  s.kind === 'view3d' && !!drawnView3d(m, s.id).failed;

/** Obálka primitiv kresby (jednou na model – volá se při tahu kresby pro všechny ostatní). */
const boxMemo = modelMemo(
  drawKey,
  (m: Model, kind: DirectKind, id: string, layout?: ScheduleLayout) => {
    const d = fullDrawing(memo(m, kind, id, layout));
    return kind === 'view' && !m.views[id]?.kind ? planEnvelope(d) : envelope(d);
  },
  24,
);

/** Místo kolem domu pro terén (mm na papíře). */
const TERRAIN_MARGIN = 15;

/**
 * Rozsah půdorysu: terén kolem stavby rámeček kresby na výkrese nenafoukne, dostane jen proužek kolem ostatní kresby
 * (dál ho ořízne rámeček, zvětší se úchopem). Bez terénu obálka všeho.
 */
function planEnvelope(d: Drawing): Box | null {
  const rest = d.primitives.filter((p) => !PLAN_ROLES.has(p.source.role));
  const all = envelope(d);
  const own = rest.length < d.primitives.length ? envelope({ ...d, primitives: rest }) : null;
  if (!all || !own) return all;
  const k = TERRAIN_MARGIN * d.scale;
  return {
    min: { x: Math.max(all.min.x, own.min.x - k), y: Math.max(all.min.y, own.min.y - k) },
    max: { x: Math.min(all.max.x, own.max.x + k), y: Math.min(all.max.y, own.max.y + k) },
  };
}

const boxes = new WeakMap<Drawing, Box | null>();

/** Rozsah 3D pohledu: rámeček perspektivy, u axonometrie obálka kresby. */
function box3d(m: Model, id: string): Box | null {
  const v = m.views3d[id];
  if (!v) return null;
  const { drawing } = drawnView3d(m, id);
  if (!drawing || v.projection === 'perspective') return cameraFrame(v);
  if (!boxes.has(drawing)) boxes.set(drawing, envelope(drawing));
  return boxes.get(drawing) ?? null;
}

/** Rozsah kresby: výřez uloženého pohledu, jinak obálka primitiv; prázdná nebo chybějící kresba = null. */
export function sourceBox(m: Model, s: SheetSource): Box | null {
  if (s.kind === 'view3d') return box3d(m, s.id);
  if (!sourceExists(m, s)) return null;
  const crop = s.kind === 'view' ? m.views[s.id]?.crop : null;
  return crop ?? boxMemo(drawnModel(m, s.kind), s.kind, s.id, s.layout);
}
