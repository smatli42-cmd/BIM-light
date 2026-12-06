// Sloupky a patky schodiště v půdorysu (S5a; ČSN 01 3420, ČSN EN ISO 128-20 – neviditelné hrany čárkovaně,
// průřezy kovů malé tloušťky se vyčerní – beam/csn.ts):
// - sloupek proříznutý rovinou řezu: profil perem řezu, v hrubé a střední podrobnosti vyčerněný, v jemné šrafa
//   materiálu (jako ocelový trám, K3);
// - sloupek celý pod rovinou řezu (zakrytý podestou): obrys profilu skrytou čarou, od střední podrobnosti;
// - patky (pod terénem / pod nástupem): obrys skrytou čarou, od střední podrobnosti.
// V podlaží nad se podpory nekreslí (jsou pod podestou i pod podlahou).
import { union } from '../covering/polygon.ts';
import { steelCutLook, steelFill } from '../beam/csn.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { LINE_USE, aboveStroke } from '../line-type/uses.ts';
import type { Model } from '../model/types.ts';
import type { Detail, ResolvedEffect } from '../style/types.ts';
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
  eff: ResolvedEffect,
): Primitive[] {
  const cutZ = ctx.cutZ;
  if (!eff.visible || cutZ === null) return [];
  const src = (role: string) => ({ elementId: s.id, role });
  const hidden: Stroke = { pen: eff.projectionPen, color: eff.lineColor, lineType: LINE_USE.hidden };
  const cut: Stroke = { pen: eff.cutPen, color: eff.lineColor, lineType: eff.lineType };
  const fine = ctx.detail !== 'coarse';
  const out: Primitive[] = [];
  const hiddenBlock = (f: SupportFooting | null, role: string) => {
    if (f && fine)
      out.push({ kind: 'line', points: f.outline, closed: true, stroke: hidden, source: src(role) });
  };
  for (const sp of supportParts(m, s, g, stairSolids(g, s.width))) {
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
      for (const sh of shapes)
        for (const r of [sh.outer, ...sh.holes])
          out.push({ kind: 'line', points: r, closed: true, stroke: cut, source: src('sloupek v řezu') });
    } else if (fine) {
      const stroke = sp.bottom >= cutZ ? aboveStroke({ color: hidden.color }) : hidden;
      out.push({
        kind: 'line',
        points: sp.outline,
        closed: true,
        stroke,
        source: src('sloupek pod podestou'),
      });
    }
  }
  hiddenBlock(startFootingOf(s, g), 'patka pod nástupem');
  return out;
}
