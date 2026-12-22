// Zábradlí ve 3D pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.5): dvě pole na hraně desky z těles jádra
// (railingSolids – stejná jako ve 3D pohledu a IFC).
import { railingSolids, SIDE_GAP, type RailingType } from '@bim-light/core';
import { renderSolids } from '../field-picture/render-solids.ts';
import { box, cross, norm, sub, type P3, type Solid } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { twoFields } from './elevation.ts';

const KEY: Readonly<Record<string, string>> = { rail: 'rail', post: 'post' };

function solids(t: RailingType): Solid[] {
  const y = t.posts.mount === 'side' ? -(t.posts.depth / 2 + SIDE_GAP) : 60;
  return railingSolids(twoFields(t, y)).map((x) => {
    const kind = x.key.split(':')[0] ?? '';
    const faces = x.faces.map((f) => {
      const pts = f.map((p): P3 => [p.x, p.y, p.z]);
      const [a, b, c] = pts as [P3, P3, P3];
      return { pts, n: norm(cross(sub(b, a), sub(c, a))) };
    });
    return {
      ...{ faces, k: KEY[kind] ?? 'fill', g: kind === 'glass' ? ('g' as const) : ('a' as const) },
      // Sloupky stojí před výplní, madlo přes oboje.
      bias: kind === 'rail' ? 400 : kind === 'post' ? 0 : -150,
    };
  });
}

export function solidPicture(t: RailingType, { w, h }: StageSize): string {
  const deck = box([-50, 2 * t.posts.spacing + 50], [0, 900], [-200, 0], 'c', { bias: -5000 });
  return renderSolids([deck, ...solids(t)], {
    ...{ az: -62, el: 20, w, h, step: 200 },
    pad: [60, 30, 50, 30],
    label: 'Zábradlí ve 3D',
  });
}
