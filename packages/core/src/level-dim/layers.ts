// Hranice vrstev skladby desky a střechy pro výškovou kótu (detail skladby, vzor uživatele 2026-11-30;
// Revit Spot Elevation na hranu vrstvy, Archicad výšková kóta na vrstvu). Hranice se počítají z typu prvku
// (skladba je uložená odspodu), takže změna skladby kótu hned přepočítá (základ 4). Deska je vodorovná,
// střecha šikmá – její výška se bere v místě kóty na výkrese řezu (stejná rovina jako kresba řezu).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofCross } from '../composition-tag/roof.ts';
import { slabLevels } from '../slab/geometry.ts';
import { slopedBoundsFromTop, type LevelPlace } from '../flat-roof/level.ts';

/** Místo na výkrese řezu (šikmá střecha, deska se spádem), nebo bod v půdorysu (deska se spádem). */
export type LevelAt = LevelPlace;

/** Tloušťky vrstev shora dolů; null = prvek nemá skladbu (není deska ani střecha). */
export function layerThicknesses(model: Model, elementId: Id): number[] | null {
  const el = model.elements[elementId];
  if (el?.category !== 'slab' && el?.category !== 'roof') return null;
  const t = el.category === 'slab' ? model.slabTypes[el.typeId] : model.roofTypes[el.typeId];
  const comp = t ? model.compositions[t.compositionId] : undefined;
  return comp ? comp.layers.map((l) => l.thickness).reverse() : null;
}

/** Svislá vzdálenost hranice `boundary` (shora) od horního líce v poměru k celé tloušťce (0–1). */
function fromTop(ts: readonly number[], boundary: number): number | null {
  const total = ts.reduce((a, b) => a + b, 0);
  if (!Number.isInteger(boundary) || boundary < 0 || boundary > ts.length || total <= 0) return null;
  return ts.slice(0, boundary).reduce((a, b) => a + b, 0) / total;
}

/** Výška hranice vrstev nad ±0,000 (mm); null = prvek / hranice neexistuje, střecha tu není řezaná. */
export function layerZ(model: Model, elementId: Id, boundary: number, at?: LevelAt): number | null {
  const ts = layerThicknesses(model, elementId);
  const k = ts && fromTop(ts, boundary);
  const el = model.elements[elementId];
  if (k === null || k === undefined || !el) return null;
  if (el.category === 'slab') {
    const sloped = slopedBoundsFromTop(model, el, at)?.[boundary];
    if (sloped !== undefined) return Math.round(sloped * 10) / 10;
    const lv = slabLevels(model, el);
    return Math.round((lv.top - k * lv.thickness) * 10) / 10;
  }
  if (!at || !('s' in at)) return null;
  const c = roofCross(model, at.s, elementId, at.u);
  if (!c || c.normal.y <= 0) return null;
  const vertical = c.thickness / c.normal.y;
  return Math.round((c.bottom.y + (1 - k) * vertical) * 10) / 10;
}
