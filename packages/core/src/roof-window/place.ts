// Poloha střešního okna (návrh střešních oken 3.1, 3.2): rovina střechy pod bodem půdorysu, převod bodu
// na souřadnice roviny, dorovnání polohy podle ukotvení, odvozený půdorysný obrys (průmět stavebního otvoru
// v horním líci rámu) a pole mezi krokvemi. Jen výpočet.
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { allRoofs, stayingFirst } from '../roof/queries.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import { rafterPositions } from '../roof-frame/rafters.ts';
import type { RoofOpeningPlace, SlabOpening } from '../slab-opening/types.ts';
import { openingCorners, roofWindowFrame, settlePlace, type RoofWindowFrame } from './frame.ts';

export interface RoofPlaneRef {
  readonly roofId: Id;
  readonly edge: number;
}

/** Šikmá rovina střechy pod bodem půdorysu (střechy podlaží `storeyId` mají přednost); null = žádná. */
export function roofPlaneAt(model: Model, p: Vec2, storeyId?: Id, roofId?: Id): RoofPlaneRef | null {
  const roofs = allRoofs(model)
    .filter((r) => r.variant.kind === 'main' && (!roofId || r.id === roofId))
    .sort((a, b) => Number(b.storeyId === storeyId) - Number(a.storeyId === storeyId));
  for (const r of stayingFirst(roofs)) {
    const g = roofGeometry(model, r);
    const q = g.planes.find((x) => insidePoly(p, x.polygon) && (g.edges[x.edge]?.tan ?? 0) > 0);
    if (q) return { roofId: r.id, edge: q.edge };
  }
  return null;
}

/** Bod půdorysu jako (s, t) v rovině spodního líce rámu. */
export function planToRoof(f: RoofWindowFrame, p: Vec2): { s: number; t: number } {
  const e = f.edge;
  const h = dot(e.n, p) - e.c;
  return { s: dot(e.d, sub(p, e.a)), t: (h + f.w0 * f.sin) / f.cos };
}

/** Půdorysný obrys otvoru: průmět stavebního otvoru v horním líci rámu. */
export const roofOpeningOutline = (f: RoofWindowFrame, p: RoofOpeningPlace): Vec2[] =>
  openingCorners(f, p, f.wTop).map((q) => ({ x: q.x, y: q.y }));

/** Otvor po přepočtu polohy podle ukotvení a s novým obrysem (beze změny, když hostitel chybí). */
export function settleRoofOpening(model: Model, o: SlabOpening): SlabOpening {
  const f = roofWindowFrame(model, o);
  if (!f || !o.roofPlace) return o;
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  const sized = t ? { ...o.roofPlace, width: t.width, height: t.height } : o.roofPlace;
  const place = settlePlace(model, f, o.storeyId, sized);
  return { ...o, roofPlace: place, outline: roofOpeningOutline(f, place) };
}

/** Šířka krokve krovu na střeše (mm); střecha bez krovu 100. */
export function roofRafterWidth(model: Model, roofId: Id): number {
  const frame = Object.values(model.roofFrames).find((x) => x.roofId === roofId);
  return (frame && model.beamTypes[frame.settings.rafterTypeId]?.width) ?? 100;
}

/**
 * Střed pole mezi krokvemi, do kterého se otvor šířky `width` vejde (krokve generátoru krovu bez úprav
 * u otvorů); null = střecha nemá krov, nebo se otvor do pole kolem `s` nevejde.
 */
export function rafterBayCenter(model: Model, f: RoofWindowFrame, s: number, width: number): number | null {
  const frame = Object.values(model.roofFrames).find((x) => x.roofId === f.roof.id);
  if (!frame?.settings.rafters) return null;
  const w = roofRafterWidth(model, f.roof.id);
  const e = f.edge;
  const n = f.geo.edges.length;
  const ds = f.plane.polygon.map((v) => dot(e.d, v));
  const idx = f.geo.edges.indexOf(e);
  const gable = [f.geo.edges[(idx + n - 1) % n], f.geo.edges[(idx + 1) % n]];
  const base = dot(e.d, e.a);
  const pos = rafterPositions(
    [base, dot(e.d, e.b)],
    [Math.min(...ds), Math.max(...ds)],
    w,
    frame.settings.spacing,
    [!!gable[0]?.gable, !!gable[1]?.gable],
  ).map((x) => x.s - base);
  const k = pos.findIndex((x, i) => i + 1 < pos.length && x <= s && s <= (pos[i + 1] as number));
  if (k < 0) return null;
  const [a, b] = [(pos[k] as number) + w / 2, (pos[k + 1] as number) - w / 2];
  return b - a >= width ? (a + b) / 2 : null;
}
