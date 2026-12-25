// Pas ve 3D (docs/maketa-zaklady.md, typy.mjs d3Pas): roh, T styk a volný konec z těles jádra, bednění světlejší.
import { footingSample, footingTypeSolids } from '@bim-light/core';
import { renderSolids } from '../field-picture/render-solids.ts';
import { extrude, tapered, withoutSeams, type P2, type Solid } from '../field-picture/solids.ts';
import type { StageSize, Turn } from '../type-editor/shell/types.ts';
import { partKey, widthKey, type FootingPicture } from './keys.ts';

/** Vyšší část leží na nižší – při stejné hloubce je vidět ona. */
const UP_BIAS = 400;

export function solidPicture(
  { m, t }: FootingPicture,
  { w, h }: StageSize,
  turn: Turn = { az: 0, el: 0 },
): string {
  const list = footingTypeSolids(footingSample(m, t));
  const last = t.parts.length - 1;
  const plane = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] } as const;
  // Zkosená část je jeden díl z víc kusů nad sebou, jejich společné hrany se nekreslí.
  const sloped = new Set(list.flatMap((b) => (b.top ? [b.layer] : [])));
  const levelOf = (b: (typeof list)[number]) => (sloped.has(b.layer) ? `${b.layer}` : `${b.layer}|${b.z0}`);
  const levels = [...new Set(list.map(levelOf))];
  const solids = levels.flatMap((level): Solid[] =>
    withoutSeams(
      list
        .filter((b) => levelOf(b) === level)
        .map((b) => {
          const ring = (list: typeof b.outline) => list.map((p): P2 => [p.x, p.y]);
          const o = { k: `${partKey(b.layer)} ${widthKey(b.layer)}`, bias: (last - b.layer) * UP_BIAS };
          const tone = b.formwork ? 'b' : 'a';
          return b.top
            ? tapered(ring(b.outline), ring(b.top), [b.z0, b.z1], tone, o)
            : extrude(plane, ring(b.outline), [b.z0, b.z1], tone, o);
        }),
    ),
  );
  const view = { az: -60 + turn.az, el: Math.max(-10, Math.min(85, 30 + turn.el)) };
  return renderSolids(solids, {
    ...{ ...view, w, h, step: 150, pad: [26, 40, 26, 40] },
    label: 'Základový pas ve 3D',
  });
}
