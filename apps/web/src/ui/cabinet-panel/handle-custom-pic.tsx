// Dlaždice vlastního madla (STAV-p2b KOV, Rozhodl Code 6): čelo zepředu jako u vestavěných úchytek a na něm
// obrysy těles šablony ve výchozích mírách, zmenšené do dlaždice.
import { handleFrontView, type FrontStyleSpec, type Model } from '@bim-light/core';
import { Pic, type Px } from './draw.tsx';
import { Face } from './face-pic.tsx';

const W = 76;
const SOLID: FrontStyleSpec = { kind: 'solid' };

export function CustomHandlePic({ m, templateId }: { m: Model; templateId: string }) {
  const r: Px = { x: 10, y: 8, w: 64, h: 80 };
  const v = handleFrontView(m, templateId);
  // Madlo nanejvýš 34 b vysoké a 14 b široké, střed u pravé hrany čela.
  const k = Math.min(34 / Math.max(v.h, 1), 14 / Math.max(v.w, 1), 0.3);
  const [cx, cy] = [58, 26];
  const pt = (q: { x: number; y: number }) =>
    `${(cx + (q.x - v.w / 2) * k).toFixed(1)},${(cy - (q.y - v.h / 2) * k).toFixed(1)}`;
  return (
    <Pic w={W} h={50}>
      <Face r={r} style={SOLID} k={0.25} />
      {v.outlines.map((o, i) => (
        <path
          key={i}
          d={[o.outer, ...o.holes].map((ps) => `M${ps.map(pt).join(' ')}Z`).join('')}
          fill-rule="evenodd"
          class="d-hlf"
        />
      ))}
    </Pic>
  );
}
