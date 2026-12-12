// Šikmina skříně (připomínka uživatele 2026-12-11): plochy, pod kterými skříň končí. Bez zámku = spodní líc
// střech nad podlažím posunutý o odsazení (kolmo na střechu); se zámkem = ruční rovina kolmá na stranu skříně
// (základ 16 – ruční úprava se zámkem, střecha ji nepřepisuje). Horní líc zaklopení leží na šikmině.
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofPrisms } from '../wall-roof/prisms.ts';
import { buildingUnderside, zAt, type RoofFace, type ZPlane } from '../wall-roof/underside.ts';
import { boxOutline, cabinetBox, cabinetFrame, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import type { Cabinet, CabinetSlope, ManualSlope, SlopeLow } from './types.ts';

export const DEFAULT_SLOPE: CabinetSlope = { offset: 0, cover: true, manual: null };

export const slopeOf = (c: Cabinet): CabinetSlope => c.slope ?? DEFAULT_SLOPE;

/** Rovina posunutá kolmo na sebe o `d` dolů (d > 0). */
export function lowered<T extends ZPlane>(p: T, d: number): T {
  return d ? { ...p, c: p.c - d * Math.hypot(1, p.a, p.b) } : p;
}

/** Rovina v lokální soustavě skříně: z (od spodku skříně) = z0 + gx·x + gy·y. */
interface LocalPlane {
  readonly z0: number;
  readonly gx: number;
  readonly gy: number;
}

function toWorld(f: CabinetFrame, l: LocalPlane): ZPlane {
  const { ex, ey, origin: o } = f;
  const a = l.gx * ex.x + l.gy * ey.x;
  const b = l.gx * ex.y + l.gy * ey.y;
  return { a, b, c: f.z0 + l.z0 - l.gx * dot(ex, o) - l.gy * dot(ey, o) };
}

function toLocal(f: CabinetFrame, p: ZPlane): LocalPlane {
  const g = { x: p.a, y: p.b };
  return { z0: zAt(p, f.origin) - f.z0, gx: dot(g, f.ex), gy: dot(g, f.ey) };
}

/** Ruční šikmina jako rovina v lokální soustavě (nízká strana `low` ve výšce `height`). */
function manualPlane(k: LocalBox, m: ManualSlope): LocalPlane {
  const t = Math.tan((m.angle * Math.PI) / 180);
  if (m.low === 'front') return { z0: m.height - t * k.y, gx: 0, gy: t };
  if (m.low === 'back') return { z0: m.height + t * (k.y + k.dy), gx: 0, gy: -t };
  if (m.low === 'left') return { z0: m.height - t * k.x, gx: t, gy: 0 };
  return { z0: m.height + t * (k.x + k.dx), gx: -t, gy: 0 };
}

/** Plochy šikminy nad skříní (horní líc zaklopení); prázdné = skříň pod střechou není. */
export function slopeFaces(model: Model, c: Cabinet, roof?: readonly RoofFace[]): RoofFace[] {
  const s = slopeOf(c);
  const f = cabinetFrame(model, c);
  if (s.manual) {
    const k = cabinetBox(c);
    const big = { ...k, x: k.x - 1, y: k.y - 1, dx: k.dx + 2, dy: k.dy + 2 };
    const plane = toWorld(f, manualPlane(k, s.manual));
    return [{ ...plane, roofId: '', polygon: boxOutline(f, big) }];
  }
  return (roof ?? buildingUnderside(model, c.storeyId)).map((r) => lowered(r, s.offset));
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Šikmina ze střechy podle verze modelu (dotaz a info box ji čtou opakovaně). */
const roofSlopeCache = new WeakMap<Model, Map<string, ManualSlope | null>>();

/**
 * Ruční šikmina odvozená z plochy šikminy, která skříň řeže nejvíc (zamknutí současného stavu jako
 * „Zamknout“ v Revitu); sklon se zaokrouhlí na kolmici ke straně skříně. null = nad skříní střecha není.
 */
export function slopeFromRoof(model: Model, c: Cabinet): ManualSlope | null {
  if (model.cabinets?.[c.id] !== c) return computeFromRoof(model, c);
  let byId = roofSlopeCache.get(model);
  if (!byId) roofSlopeCache.set(model, (byId = new Map()));
  if (!byId.has(c.id)) byId.set(c.id, computeFromRoof(model, c));
  return byId.get(c.id) ?? null;
}

function computeFromRoof(model: Model, c: Cabinet): ManualSlope | null {
  const f = cabinetFrame(model, c);
  const k = cabinetBox(c);
  const faces = slopeFaces(model, { ...c, slope: { ...slopeOf(c), manual: null } });
  const top = f.z0 + k.z + k.dz;
  const parts = roofPrisms(faces, [boxOutline(f, k)], f.z0 + k.z, top, 0);
  const lowest = (pl: ZPlane, poly: readonly Vec2[]) => Math.min(...poly.map((q) => zAt(pl, q)));
  const cutting = parts.filter((p) => lowest(p.top, p.polygon) < top - 0.5);
  if (!cutting.length) return null;
  const best = cutting.reduce((a, b) => (lowest(b.top, b.polygon) < lowest(a.top, a.polygon) ? b : a));
  const l = toLocal(f, best.top);
  const alongY = Math.abs(l.gy) >= Math.abs(l.gx);
  const g = alongY ? l.gy : l.gx;
  const low: SlopeLow = alongY ? (g > 0 ? 'front' : 'back') : g > 0 ? 'left' : 'right';
  const edge = { front: { x: k.x + k.dx / 2, y: k.y }, back: { x: k.x + k.dx / 2, y: k.y + k.dy } };
  const side = { left: { x: k.x, y: k.y + k.dy / 2 }, right: { x: k.x + k.dx, y: k.y + k.dy / 2 } };
  const at = { ...edge, ...side }[low];
  const height = zAt(best.top, toPlan(f, at.x, at.y)) - f.z0;
  return { low, angle: r1((Math.atan(Math.abs(g)) * 180) / Math.PI), height: Math.round(height) };
}

/** Vodorovná vzdálenost bodu od počátku po ose (pro rozměry zaklopení). */
export const along = (o: Vec2, axis: Vec2, p: Vec2) => dot(sub(p, o), axis);
