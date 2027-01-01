// Obložení střechy pod boční zdí vikýře (nález ze skutečného projektu, bod 5): otvor ve střeše sahá k vnějšímu líci zdi, ale
// zespodu je v místnosti vidět jen podhled. Vrstvy pod nosnou vrstvou proto jdou pod zdí až k jejímu vnitřnímu líci a zeď
// začíná nad nimi (wall-roof/cheek-base.ts). Platí i pro odpojený vikýř: rozhoduje zeď stojící na spodním líci střechy.
import { clipRect, difference, planePolygon } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { openHoles } from '../wall-roof/open-holes.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { holeShape } from './hole-shape.ts';
import { roofHoleOutlines, roofHoles } from './holes.ts';
import { roofGeometry } from './planes.ts';
import { findRoof, roofLayerOffsets, roofLayers } from './queries.ts';

/** Přesnost uloženého odsazení spodku zdi (mm). */
const SAME = 1;
/** Dál než kterýkoli otvor ve střeše (mm). */
const BEYOND = 1e5;

/** Kolmé odsazení spodního líce obložení, nosné vrstvy a horního líce střechy; null = pod nosnou vrstvou nic není. */
function levels(m: Model, roofId: Id): { under: number; top: number } | null {
  const roof = findRoof(m, roofId);
  const D = roof ? roofLayerOffsets(roofLayers(m, roof)) : [];
  const [under, top] = [D[0] ?? 0, D.at(-1) ?? 0];
  return under < 0 ? { under, top } : null;
}

/**
 * Odsazení spodku zdi od horního líce roviny se strmostí `steep`: zeď na spodním líci střechy začíná až nad obložením,
 * jiná tam, kde má uložené.
 */
export function cheekOffset(m: Model, base: NonNullable<Wall['roofBase']>, steep: number): number {
  const l = levels(m, base.roofId);
  return l && Math.abs(base.offset - (l.under - l.top) * steep) < SAME ? -l.top * steep : base.offset;
}

/** Stojí zeď na spodním líci střechy, takže pod ní pokračuje obložení? */
export function onLining(m: Model, w: Wall): boolean {
  const roof = findRoof(m, w.roofBase?.roofId);
  const base = w.roofBase;
  if (!roof || !base || w.variant.kind !== 'main' || !levels(m, roof.id)) return false;
  return roofGeometry(m, roof).planes.some((p) => cheekOffset(m, base, 1 / p.normal.z) !== base.offset);
}

/** Pruh pod zdí; po spádu nahoru pokračuje po boku otvoru, i když je zeď kratší než otvor (odpojený vikýř). */
function stripUnder(m: Model, w: Wall): Vec2[] {
  const ring = wallFootprint(m, w);
  const roof = findRoof(m, w.roofBase?.roofId);
  const { start, end } = w.path;
  const l = dist(start, end);
  if (!roof || w.path.kind !== 'line' || l < 1) return ring;
  const d = { x: (end.x - start.x) / l, y: (end.y - start.y) / l };
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const plane = roofGeometry(m, roof).planes.find((p) => pointInPolygon(mid, p.polygon));
  const fall = plane ? plane.normal.x * d.x + plane.normal.y * d.y : 0;
  if (!plane || Math.abs(fall) < 0.99 * Math.hypot(plane.normal.x, plane.normal.y)) return ring;
  const up = fall > 0 ? -1 : 1;
  const along = (p: Vec2) => (p.x - mid.x) * d.x + (p.y - mid.y) * d.y;
  return ring.map((p) =>
    along(p) * up > 0 ? { x: p.x + d.x * up * BEYOND, y: p.y + d.y * up * BEYOND } : p,
  );
}

export interface LiningHoles {
  /** Kolik vrstev odspodu je obložení. */
  readonly count: number;
  /** Otvory, které do něj opravdu sahají (bez pruhů pod bočními zdmi). */
  readonly holes: readonly (readonly Vec2[])[];
}

/** Otvory v obložení střechy; 3D scéna podle výsledku pozná, že posun jiné zdi střechu nemění. */
export const liningHoles = (model: Model, roofId: Id): LiningHoles =>
  readValue(model, `liningHoles/${roofId}`, (m) => compute(m, roofId));

function compute(m: Model, roofId: Id): LiningHoles {
  const roof = findRoof(m, roofId);
  const count = roof ? roofLayers(m, roof).findIndex((l) => l.function === 'core') : 0;
  const walls = count > 0 ? allWalls(m).filter((w) => w.roofBase?.roofId === roofId && onLining(m, w)) : [];
  if (!walls.length) return { count: 0, holes: roofHoles(m, roofId) };
  const strips = walls.map((w) => ({ foot: wallFootprint(m, w), strip: stripUnder(m, w) }));
  // Prodloužený pruh smí jen do otvoru své zdi: za hřebenem by visel v otvoru protějšího vikýře.
  const left = roofHoleOutlines(m, roofId).flatMap((o) => {
    const own = strips.filter((s) => clipRect(planePolygon(o), s.foot).length);
    return difference(
      planePolygon(o),
      own.map((s) => s.strip),
    );
  });
  return { count, holes: left.flatMap(openHoles).flatMap((p) => holeShape(p.outer)?.parts ?? []) };
}
