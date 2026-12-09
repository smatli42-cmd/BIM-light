// Sloupky a patky schodiště v půdorysu (S5a; ČSN 01 3420, ČSN EN ISO 128-20 – neviditelné hrany čárkovaně,
// průřezy kovů malé tloušťky se vyčerní – beam/csn.ts):
// - sloupek proříznutý rovinou řezu: obrys (položka stair.supportCut, tenký – pokyn uživatele 2026-12-09), v hrubé
//   a střední podrobnosti vyčerněný, v jemné šrafa materiálu (jako ocelový trám, K3);
// - sloupek celý pod rovinou řezu (zakrytý podestou): obrys profilu skrytou čarou, od střední podrobnosti;
// - patky (pod terénem / pod nástupem): obrys skrytou čarou, od střední podrobnosti.
// V podlaží nad se podpory nekreslí (jsou pod podestou i pod podlahou). Zakryté a nad řezem = položky
// stair.supportHidden a stair.supportAbove (od střední podrobnosti – tovární hodnota katalogu).
import { union } from '../covering/polygon.ts';
import { steelCutLook, steelFill } from '../beam/csn.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { ItemLine } from '../style/items/types.ts';
import type { Detail } from '../style/types.ts';
import { materialHatch, type DrawLookup } from '../wall/draw-hatch.ts';
import type { StairGeometry } from './geometry.ts';
import { stairSolids } from './solids.ts';
import { startFootingOf, supportParts, type SupportFooting } from './supports.ts';
import type { Stair } from './types.ts';

export interface SupportPlanContext {
  /** Rovina řezu nad ±0 (mm); null = podlaží nad. */
  readonly cutZ: number | null;
  readonly detail: Detail;
  readonly look: DrawLookup;
}

export function drawStairSupports(
  m: Model,
  s: Stair,
  g: StairGeometry,
  ctx: SupportPlanContext,
  gx: ElementGraphics,
): Primitive[] {
  const eff = gx.effect;
  const cutZ = ctx.cutZ;
  if (!eff.visible || cutZ === null) return [];
  const src = (role: string) => ({ elementId: s.id, role });
  const [hidden, above] = [gx.item('stair.supportHidden'), gx.item('stair.supportAbove')];
  const cut = gx.item('stair.supportCut');
  const out: Primitive[] = [];
  /** Uzavřený obrys čarou položky; skrytá položka = nic. */
  const ring = (points: readonly Vec2[], item: ItemLine | null, role: string) => {
    if (item)
      out.push({ kind: 'line', points: [...points], closed: true, stroke: item.stroke, source: src(role) });
  };
  const hiddenBlock = (f: SupportFooting | null, role: string) => f && ring(f.outline, hidden, role);
  for (const sp of supportParts(m, s, g, stairSolids(g))) {
    hiddenBlock(sp.footing, 'patka sloupku');
    if (sp.top === null) continue;
    if (sp.bottom < cutZ && sp.top > cutZ) {
      const shapes = union(
        [],
        sp.parts.map((p) => [...p]),
      );
      const lk = steelCutLook(ctx.detail);
      const mat = sp.materialId ?? '';
      if (lk.hatch) out.push(...sp.parts.flatMap((p) => materialHatch(mat, p, eff, ctx.look, s.id)));
      if (lk.fill) out.push(...shapes.flatMap((sh) => steelFill(sh, eff.lineColor, s.id)));
      for (const sh of shapes) for (const r of [sh.outer, ...sh.holes]) ring(r, cut, 'sloupek v řezu');
    } else {
      ring(sp.outline, sp.bottom >= cutZ ? above : hidden, 'sloupek pod podestou');
    }
  }
  hiddenBlock(startFootingOf(s, g), 'patka pod nástupem');
  return out;
}
