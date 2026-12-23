// Rozsah tlouštěk proměnných vrstev desky se spádem (plocha-strecha P4, akceptační list 6): spádová vrstva
// od nejmenší tloušťky (z desky, jinak z typu) do + největší přírůstek, vyrovnávací naopak. Pro výkaz Desky (pole Skladba) a popis
// skladby v řezu. Bez spádu = tloušťky z typu.
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import { evalLin } from './convex.ts';
import { drainageMinThickness, slabDrainSurface, slabLayerStack } from './slab.ts';

/** Nejmenší a největší tloušťka vrstvy (mm), vrstvy odspodu jako ve skladbě. */
export type LayerRange = readonly [number, number];

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Největší přírůstek spádové vrstvy nad tloušťku v typu (mm); 0 = deska spád nemá. */
export function slabMaxExtra(model: Model, slab: Slab): number {
  const s = slabDrainSurface(model, slab);
  return s ? Math.max(0, ...s.faces.flatMap((f) => f.poly.map((p) => evalLin(f.lin, p)))) : 0;
}

export function slabLayerRanges(model: Model, slab: Slab): LayerRange[] {
  const { layers, variable, level } = slabLayerStack(model, slab);
  const extra = variable >= 0 ? slabMaxExtra(model, slab) : 0;
  return layers.map((l, i) => {
    if (i === variable) {
      const min = drainageMinThickness(model, slab) ?? l.thickness;
      return [min, r1(min + extra)];
    }
    if (extra > 0 && i === level) return [r1(Math.max(0, l.thickness - extra)), l.thickness];
    return [l.thickness, l.thickness];
  });
}

const mm = (n: number) => String(n).replace('.', ',');

/** „30“ nebo „30–150“. */
export const rangeText = ([a, b]: LayerRange): string => (a === b ? mm(a) : `${mm(a)}–${mm(b)}`);

/** Skladba desky jedním řádkem odspodu: „ŽB 200 + Spádový beton 30–150 + … + Dlažba 40“. */
export function slabCompositionText(model: Model, slab: Slab): string {
  const { layers } = slabLayerStack(model, slab);
  const ranges = slabLayerRanges(model, slab);
  return layers
    .map(
      (l, i) =>
        `${model.materials[l.materialId]?.name ?? l.materialId} ${rangeText(ranges[i] ?? [l.thickness, l.thickness])}`,
    )
    .join(' + ');
}
