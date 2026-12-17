// Napojení spádu na desku (plocha-strecha P1): deska s funkcí Střecha, spádem `drainage` a spádovou vrstvou
// ve skladbě (`variable`, jako Variable v Revitu) má proměnnou tloušťku této vrstvy. Spodek desky a vrstvy
// pod spádovou vrstvou jsou rovné, vrstvy nad ní jdou se sklonem. `topOffset` = horní líc v nejnižším místě
// (u vpusti), `slabLevels` dává výšky v tomto místě (Rozhodl Code 1). Tady se z toho počítají výšky v bodě.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { splitConvex } from './convex.ts';
import { drainSurface, type DrainSurface, type SurfaceFace } from './surface.ts';
import type { Drain } from './types.ts';

/**
 * Vrstvy skladby desky (odspodu), index spádové vrstvy a vyrovnávací vrstvy (P4: terče, štěrkové lože).
 * −1 = skladba ji nemá; vyrovnávací vrstva působí jen nad spádovou (Rozhodl Code P4 2).
 */
export function slabLayerStack(model: Model, slab: Slab) {
  const t = model.slabTypes[slab.typeId];
  const layers = (t && model.compositions[t.compositionId]?.layers) || [];
  const variable = layers.findIndex((l) => l.variable === 'slope');
  const level = layers.findIndex((l) => l.variable === 'level');
  return { layers, variable, level: variable >= 0 && level > variable ? level : -1 };
}

/** Tloušťka vyrovnávací vrstvy v nejnižším místě (mm); null = skladba ji nemá. */
export function levelThickness(model: Model, slab: Slab): number | null {
  const { layers, level } = slabLayerStack(model, slab);
  return layers[level]?.thickness ?? null;
}

/** Zvednutí horního líce nad vodorovnou rovinu: přírůstek spádu, který vyrovnávací vrstva nepojme. */
export const raiseOf = (extra: number, level: number | null): number =>
  level === null ? extra : Math.max(0, extra - level);

/**
 * Nejmenší tloušťka spádové vrstvy (mm) u desky se spádem, jinak null. Chybí-li v desce, platí tloušťka
 * vrstvy v typu (Revit Variable: tloušťka v typu je ta nejmenší).
 */
export function drainageMinThickness(model: Model, slab: Slab): number | null {
  if (slab.slabFunction !== 'roof' || !slab.drainage) return null;
  const { layers, variable } = slabLayerStack(model, slab);
  const layer = layers[variable];
  return layer ? (slab.drainage.minThickness ?? layer.thickness) : null;
}

/** Vpusti v desce. */
export const slabDrains = (model: Model, slabId: Id): Drain[] =>
  Object.values(model.drains ?? {}).filter((d) => d.hostId === slabId);

/** Tvar spádové vrstvy desky; null = deska spád nemá (jiná funkce, bez spádu, bez spádové vrstvy). */
export function slabDrainSurface(model: Model, slab: Slab): DrainSurface | null {
  const d = slab.drainage;
  if (drainageMinThickness(model, slab) === null || !d || d.mode === 'none' || d.slope <= 0) return null;
  const drains = slabDrains(model, slab.id).map((x) => x.point);
  if (d.mode === 'drains' && !drains.length) return null;
  return drainSurface(slab.outline, drains, d);
}

/**
 * Výšky hranic vrstev desky v bodě (nad ±0,000, odspodu: spodní líc, hranice vrstev, horní líc). Bez spádu
 * jsou stejné všude; se spádem se hranice nad spádovou vrstvou zvednou o přírůstek v bodě.
 */
export function layerBoundsAt(model: Model, slab: Slab, p: Vec2, surface = slabDrainSurface(model, slab)) {
  const { layers, variable, level } = slabLayerStack(model, slab);
  const min = drainageMinThickness(model, slab);
  const extra = surface ? surface.extraAt(p) : 0;
  let z = slabLevels(model, slab).bottom;
  const out = [z];
  layers.forEach((l, i) => {
    // Vyrovnávací vrstva ubývá o přírůstek spádu (P4, Rozhodl Code 1–2), nejvýš na nulu.
    z += i === variable && min !== null ? min : i === level ? Math.max(0, l.thickness - extra) : l.thickness;
    out.push(z + (surface && i >= variable ? extra : 0));
  });
  return out;
}

/**
 * Horní líc desky v bodě (nad ±0,000, mm) – u desky se spádem výška skloněného povrchu. Při mnoha bodech
 * předej spočítaný povrch `s` (stavba povrchu je drahá).
 */
export function slabTopAt(
  model: Model,
  slab: Slab,
  p: Vec2,
  s: DrainSurface | null = slabDrainSurface(model, slab),
): number {
  const top = slabLevels(model, slab).top;
  return s ? top + raiseOf(s.extraAt(p), levelThickness(model, slab)) : top;
}

/**
 * Rovinné plochy, na kterých jsou hranice všech vrstev lineární: plochy spádu, u vyrovnávací vrstvy navíc
 * rozdělené čarou, kde přírůstek spádu dosáhne její tloušťky (tam se zlomí horní líc nad ní).
 */
export function layerFaces(model: Model, slab: Slab, s: DrainSurface): SurfaceFace[] {
  const t = levelThickness(model, slab);
  if (t === null) return [...s.faces];
  return s.faces.flatMap((f) => {
    const [over, under] = splitConvex(f.poly, { ...f.lin, c: f.lin.c - t });
    return [over, under].filter((poly) => poly.length).map((poly) => ({ ...f, poly }));
  });
}
