// Výřez kusu leží v ploše (navrh-jednotny-predmet J3, Rozhodl Code J3 2; dříve A4 RC 6 „doplněk mimo desku“):
// kus na ploše leží celým dílem výřez v jejím obrysu – průchodka na hraně desky by desku rozřízla. Tělo bez
// výřezu smí přesahovat (rozhoduje střed, J1). Obdélník se zkouší v rozích, kruh v 16 bodech obvodu, obrys
// (PS3) ve svých bodech.
import { toLocal, type CabinetFrame } from '../cabinet/frame.ts';
import { insideRing } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { itemFrame, itemShape, itemToPlan } from './frame.ts';
import type { Item, ItemCut } from './types.ts';

/** Body obrysu dílu výřez v soustavě kusu, o setinu mm dovnitř (hrana výřezu na hraně plochy projde). */
function cutPoints(c: ItemCut): Vec2[] {
  const [cx, cy] = [c.x + c.dx / 2, c.y + c.dy / 2];
  const [rx, ry] = [c.dx / 2 - 0.01, c.dy / 2 - 0.01];
  if (c.shape === 'polygon' && c.points)
    return c.points.map((p) => {
      const d = Math.hypot(p.x - cx, p.y - cy) || 1;
      return { x: p.x - ((p.x - cx) / d) * 0.01, y: p.y - ((p.y - cy) / d) * 0.01 };
    });
  if (c.shape === 'circle')
    return Array.from({ length: 16 }, (_, i) => {
      const a = (i * Math.PI) / 8;
      return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
    });
  return [
    { x: cx - rx, y: cy - ry },
    { x: cx + rx, y: cy - ry },
    { x: cx + rx, y: cy + ry },
    { x: cx - rx, y: cy + ry },
  ];
}

/** Leží všechny díly výřez kusu (v jeho dnešní poloze) v obrysu plochy? Kus bez výřezu ano. */
export function cutsInside(
  m: Model,
  it: Item,
  f: CabinetFrame & { readonly rings: readonly (readonly Vec2[])[] },
): boolean {
  const s = itemShape(m, it);
  if (!s?.cuts?.length) return true;
  const fr = itemFrame(m, it, s.width);
  return s.cuts.every((c) =>
    cutPoints(c).every((p) => {
      const l = toLocal(f, itemToPlan(fr, p.x, p.y));
      return f.rings.some((r) => insideRing(l, r));
    }),
  );
}
