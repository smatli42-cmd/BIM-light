// Souhrn spádu desky pro dotaz AI a info box (plocha-strecha P1): hřbety, úžlabí, šipky, nejvyšší a nejnižší
// bod horního líce a objem spádové vrstvy; P3 typy vpustí, dělicí čáry, přepady a spád úžlabí (Rozhodl Code 4 návrhu: výkaz dá objem a tloušťky, ne kladečský plán).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInSlab } from '../slab/pick.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { area, evalLin } from './convex.ts';
import { drainDiameter, drainLabel, slabScuppers } from './check.ts';
import { creases, slopeArrows } from './creases.ts';
import { drainageMinThickness, slabDrainSurface, slabDrains, slabLayerStack } from './slab.ts';
import type { DrainSurface } from './surface.ts';

/** Integrál přírůstku přes plochy (mm³): vějíř trojúhelníků, v každém průměr hodnot ve vrcholech. */
function extraVolume(s: DrainSurface): number {
  return s.faces.reduce((sum, f) => {
    const [o, ...rest] = f.poly as Vec2[];
    if (!o) return sum;
    for (let i = 0; i + 1 < rest.length; i++) {
      const [b, c] = [rest[i] as Vec2, rest[i + 1] as Vec2];
      const a = Math.abs(area([o, b, c]));
      sum += (a * (evalLin(f.lin, o) + evalLin(f.lin, b) + evalLin(f.lin, c))) / 3;
    }
    return sum;
  }, 0);
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

/** Proč deska spád nemá (null = má). */
export function drainageProblem(model: Model, slab: Slab): string | null {
  if (slab.slabFunction !== 'roof') return 'deska nemá funkci Střecha';
  if (slabLayerStack(model, slab).variable < 0) return 'skladba nemá spádovou vrstvu';
  const d = slab.drainage;
  if (!d || d.mode === 'none' || d.slope <= 0) return 'bez spádu';
  const drains = slabDrains(model, slab.id);
  if (d.mode === 'drains' && !drains.length) return 'deska nemá vpusť';
  // Po změně obrysu může vpusť zůstat mimo desku nebo v otvoru – spád se k ní dál počítá, uživatel ji posune.
  const out = drains.filter((x) => !pointInSlab(slab, x.point)).length;
  if (d.mode === 'drains' && out) return `${out === 1 ? 'vpusť leží' : `${out} vpusti leží`} mimo desku`;
  return null;
}

export function drainageReport(model: Model, slab: Slab) {
  const s = slabDrainSurface(model, slab);
  const lv = slabLevels(model, slab);
  const min = drainageMinThickness(model, slab);
  const extras = s ? s.faces.flatMap((f) => f.poly.map((p) => evalLin(f.lin, p))) : [0];
  const maxExtra = Math.max(0, ...extras);
  const plan = Math.abs(area(slab.outline));
  return {
    slabId: slab.id,
    drainage: slab.drainage ?? null,
    problem: drainageProblem(model, slab),
    drains: slabDrains(model, slab.id).map((d, i) => ({
      id: d.id,
      label: drainLabel(model, d, i),
      typeId: d.typeId ?? null,
      point: pt(d.point),
      diameter: drainDiameter(model, d),
    })),
    /** Ruční dělicí čáry (P3) a přepady v atikách. */
    lines: slab.drainage?.lines ?? [],
    scuppers: slabScuppers(model, slab).map((o) => ({
      id: o.id,
      wallId: o.hostId,
      width: o.width,
      height: o.height,
    })),
    /** Horní líc nad ±0,000: nejnižší (u vpusti) a nejvyšší bod (mm). */
    lowest: r1(lv.top),
    highest: r1(lv.top + maxExtra),
    /** Tloušťka spádové vrstvy: nejmenší a největší (mm); objem v m³. */
    minThickness: min,
    maxThickness: min === null ? null : r1(min + maxExtra),
    volume: min === null ? 0 : Math.round(((plan * min + (s ? extraVolume(s) : 0)) / 1e9) * 1000) / 1000,
    ridges: s
      ? creases(s, slab.outline)
          .filter((c) => c.kind === 'ridge')
          .map((c) => [pt(c.a), pt(c.b)])
      : [],
    valleys: s
      ? creases(s, slab.outline)
          .filter((c) => c.kind === 'valley')
          .map((c) => ({ a: pt(c.a), b: pt(c.b), slope: r1(c.slope) }))
      : [],
    arrows: s ? slopeArrows(s).map((a) => ({ at: pt(a.at), dir: a.dir, slope: r1(a.slope) })) : [],
  };
}
