// Náhled typu střešního okna v editoru (připomínka uživatele 2026-12-12, Rozhodl Code 48): okno ve výseku
// pultové střechy 35° se skladbou prvního typu střechy, kolmo k rovině, s ostěním – ne ve stěně. Prázdný
// projekt + příkazy z registru (základ 6), nic se neukládá; půdorys kreslí stejné jádro jako výkres.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Vec3 } from '../covering/frame.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Id } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import type { Model } from '../model/types.ts';
import { previewDrawing, type PlanPreview, type PlanPreviewOptions } from '../window/plan-preview.ts';
import type { WindowType } from '../window/types.ts';
import { openingCorners, roofPoint, roofWindowFrame } from './frame.ts';

/** Sklon střechy náhledu (°). */
export const ROOF_PREVIEW_SLOPE = 35;
/** Kus střechy kolem okna (mm, po rovině). */
const MARGIN = 900;

export interface RoofWindowPreview {
  readonly model: Model;
  readonly storeyId: Id;
  readonly roofId: Id;
  readonly openingId: Id;
  /** Střed okna na horním líci rámu (3D, mm) – na něj míří kamera náhledu. */
  readonly center: Vec3;
}

/** Projekt se střechou a jedním oknem typu (nebo text chyby). */
export function roofWindowPreview(type: WindowType): RoofWindowPreview | string {
  const newId = sequentialIds(7);
  const base = createEmptyProject(newId, 'Náhled střešního okna');
  const ed = new Editor(
    { ...base, windowTypes: { [type.id]: type } },
    { registry: createCoreRegistry(), newId },
  );
  const storeyId = Object.keys(base.storeys)[0];
  const roofType = Object.values(ed.model.roofTypes)[0];
  if (!storeyId || !roofType) return 'Náhled: chybí podlaží nebo typ střechy';
  const cos = Math.cos((ROOF_PREVIEW_SLOPE * Math.PI) / 180);
  const W = type.width + 2 * MARGIN;
  const D = (type.height + 2 * MARGIN) * cos;
  const roof = ed.execute('roof.create', {
    storeyId,
    typeId: roofType.id,
    rect: { a: { x: 0, y: 0 }, b: { x: W, y: D } },
    shape: 'shed',
    slope: ROOF_PREVIEW_SLOPE,
    overhang: 0,
    // Celá střecha nad rovinou řezu: okno se v půdorysu kreslí jako ve výkresu podkroví (čárkovaně nad
    // řezem) – bez pásu řezu střechou přes okno.
    refOffset: DEFAULT_CUT_HEIGHT + 200,
  });
  if (!roof.ok) return roof.error.message;
  const roofId = roof.created[0] as Id;
  const point = { x: W / 2, y: D / 2 };
  const placed = ed.execute('roofWindow.place', { roofId, point, typeId: type.id, atPoint: true });
  if (!placed.ok) return placed.error.message;
  const openingId = placed.created[0] as Id;
  const o = ed.model.slabOpenings[openingId];
  const f = o && roofWindowFrame(ed.model, o);
  if (!o?.roofPlace || !f) return 'Náhled: okno se do střechy nevložilo';
  const c = openingCorners(f, o.roofPlace, f.wTop);
  const mid = (k: 'x' | 'y' | 'z') => c.reduce((a, p) => a + p[k], 0) / c.length;
  const center = c.length ? { x: mid('x'), y: mid('y'), z: mid('z') } : roofPoint(f, 0, 0, f.wTop);
  return { model: ed.model, storeyId, roofId, openingId, center };
}

/** Půdorys náhledu: střecha a okno nakreslené jádrem výkresu (okap dole, hřeben nahoře). */
export function roofWindowPlanPreview(type: WindowType, opt: PlanPreviewOptions = {}): PlanPreview | string {
  const r = roofWindowPreview(type);
  if (typeof r === 'string') return r;
  const keep = new Set([r.roofId, r.openingId]);
  return previewDrawing(r.model, r.storeyId, keep, opt, { min: -100, max: type.width + 2 * MARGIN + 100 });
}
