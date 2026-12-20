// Geometrie kusu značky (Z1): kresba bloku → souřadnice vlastníka. Bod vložení bloku jde na `at`, kresba se
// zrcadlí podle místních os (vodorovně, svisle), zvětší (druh × poměr) a natočí. Výkresová značka (mm papíru) se v pohledu násobí
// měřítkem, aby měla na papíře stále stejnou velikost (kap. 3); modelová je v mm skutečnosti.
import type { Block2D } from '../block/types.ts';
import { mapShape } from '../drafting/transform.ts';
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { SymbolInstance } from './types.ts';

/**
 * Násobek kresby bloku v souřadnicích vlastníka: list = mm papíru (modelová 1 : 1, kap. 3), pohled = mm
 * modelu (výkresová × měřítko pohledu).
 */
export function symbolFactor(b: Block2D, s: SymbolInstance, scale: number): number {
  const paperInView = b.units === 'paper' && s.owner.kind !== 'sheet';
  return s.scale * (paperInView ? scale : 1);
}

/** Zobrazení bodu bloku do souřadnic vlastníka. */
export function symbolPointMap(b: Block2D, s: SymbolInstance, k: number): (p: Vec2) => Vec2 {
  const a = (s.angleDeg * Math.PI) / 180;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const mx = s.mirrorH ? -1 : 1;
  const my = s.mirrorV ? -1 : 1;
  return (p) => {
    const x = (p.x - b.base.x) * k * mx;
    const y = (p.y - b.base.y) * k * my;
    return { x: s.at.x + x * c - y * sn, y: s.at.y + x * sn + y * c };
  };
}

/** Orientace kresby se obrátí jen při jednom zrcadlení z dvou (oblouky a výdutě se obrátí jen při jednom zrcadlení z dvou). */
export const symbolMirrored = (s: SymbolInstance): boolean => s.mirrorH !== s.mirrorV;

/** Tvar kresby bloku v souřadnicích vlastníka (poloměry kružnic a oblouků se zvětší také). */
export function symbolShape(shape: DraftShape, f: (p: Vec2) => Vec2, k: number, mirror: boolean): DraftShape {
  const out = mapShape(shape, f, mirror);
  if (out.kind === 'circle' || out.kind === 'arc') return { ...out, radius: out.radius * k };
  return out;
}

/** Obálka bodů (min, max); prázdné = null. */
export function boundsOf(pts: readonly Vec2[]): { min: Vec2; max: Vec2 } | null {
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    min: { x: Math.min(...xs), y: Math.min(...ys) },
    max: { x: Math.max(...xs), y: Math.max(...ys) },
  };
}
