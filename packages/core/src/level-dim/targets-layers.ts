// Cíle výškové kóty na hranicích vrstev skladby (detail, vzor uživatele 2026-11-30): u desky vnitřní hranice
// (horní a spodní líc jsou už hrany prvku), u střechy všechny včetně líců – střecha je šikmá, výška se bere
// v místě kurzoru (`zAt`). Řez vidí jen řezanou střechu (hranice v pohledu nekótujeme).
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { roofLines } from '../section-dim/roof-lines.ts';
import { cutLayerZ, layerThicknesses, layerZ } from './layers.ts';
import type { LevelTarget } from './targets.ts';

interface Row {
  readonly elementId: string;
  readonly u0: number;
  readonly u1: number;
}

/** Výška cíle v místě u (šikmá střecha), jinak pevná výška; NaN = tady hranice není. */
export const targetZ = (t: LevelTarget, u: number): number =>
  t.zAt ? (t.zAt(levelTargetU(t, u)) ?? Number.NaN) : t.z;

/** Místo kóty na šikmé hraně: klik kousek za koncem (na hraně okapu) platí pro její konec. */
export const levelTargetU = (t: LevelTarget, u: number): number =>
  t.zAt ? Math.min(t.u1, Math.max(t.u0, u)) : u;

/** Rozsah nakreslené hranice střechy v celých mm; nenakreslená má rozsah celé střechy. */
function roofSpan(model: Model, s: Section, r: Row, boundary: number): { u0: number; u1: number } {
  const own = roofLines(model, s).filter(
    (l) => !l.seen && l.elementId === r.elementId && l.boundary === boundary,
  );
  if (!own.length) return { u0: r.u0, u1: r.u1 };
  return {
    u0: Math.ceil(Math.min(...own.map((l) => l.a.x)) - 1e-6),
    u1: Math.floor(Math.max(...own.map((l) => l.b.x)) + 1e-6),
  };
}

export function layerTargets(model: Model, s: Section, rows: readonly Row[]): LevelTarget[] {
  return rows.flatMap((r) => {
    const ts = layerThicknesses(model, r.elementId);
    if (!ts || ts.length < 1) return [];
    const roof = model.elements[r.elementId]?.category === 'roof';
    const all = Array.from({ length: ts.length + 1 }, (_, i) => i);
    const bounds = roof ? all : all.slice(1, -1);
    return bounds.flatMap((boundary): LevelTarget[] => {
      const ref = { kind: 'layer', elementId: r.elementId, boundary } as const;
      if (!roof) {
        const z = layerZ(model, r.elementId, boundary);
        return z === null ? [] : [{ ref, z, u0: r.u0, u1: r.u1 }];
      }
      const zAt = (u: number) => cutLayerZ(model, r.elementId, boundary, { s, u });
      const { u0, u1 } = roofSpan(model, s, r, boundary);
      const samples = [0.5, 0.25, 0.75, 0.05, 0.95].map((k) => zAt(u0 + k * (u1 - u0)));
      const z = samples.find((v) => v !== null);
      return z === undefined || z === null ? [] : [{ ref, z, u0, u1, zAt }];
    });
  });
}
