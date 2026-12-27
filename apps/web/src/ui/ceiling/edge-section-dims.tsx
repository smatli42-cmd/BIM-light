// Kóty velkého řezu hranou (docs/navrh-podhledy/rezy.js, rezDetail): které míry tvar ukazuje a jak se kreslí.
import { isCurtain, type CeilingEdgeType } from '@bim-light/core';
import type { P } from './edge-shapes.ts';

/** Kóta mezi dvěma body řezu (x napříč hranou, y nahoru, mm); `shift` posune text vodorovné kóty. */
export interface SectionDim {
  readonly a: P;
  readonly b: P;
  readonly text: string;
  readonly shift?: number;
}

const mm = (v: number) => String(Math.round(v));

/** Rozměry obrázku: rozdíl výšek, šířka na každou stranu a kolikrát je větší než běžný řez. */
interface View {
  readonly wall: boolean;
  readonly dz: number;
  readonly side: number;
  readonly size: number;
}

/** Kóty hrany mezi výškami: rozdíl výšek vpravo a míry tvaru. */
function betweenDims(t: CeilingEdgeType, { dz, side, size }: View): SectionDim[] {
  const w = t.width ?? 0;
  const under = -46 * size;
  const across = (a: number, b: number, text: string): SectionDim => ({ a: [a, under], b: [b, under], text });
  const up = (x: number, a: number, b: number): SectionDim => ({ a: [x, a], b: [x, b], text: mm(b - a) });
  const out = [up(side - 20, 0, dz)];
  if (t.kind === 'led' || t.kind === 'floating') out.push(across(-w, 0, mm(w)));
  if (t.kind === 'led') {
    const lip = Math.min(t.height ?? 0, dz - 20);
    out.push(up(44 * size, 0, lip), up(84 * size, lip, dz));
  }
  if (t.kind === 'step' || t.kind === 'custom') out.push(across(0, w, mm(w)));
  if (t.kind === 'round') {
    const r = Math.min(t.radius ?? 0, dz);
    out.push(across(0, r, `R ${mm(r)}`));
  }
  return out;
}

/** Kóty ukončení u stěny (líc stěny v x = 0): snížení pod stropem a šířka kaslíku nebo spáry. */
function wallDims(t: CeilingEdgeType, { dz, side, size }: View): SectionDim[] {
  const w = t.width ?? 0;
  if (t.kind === 'gap') return [{ a: [-w, -46 * size], b: [0, -46 * size], text: mm(w), shift: -26 * size }];
  if (t.kind === 'fixed' || t.kind === 'moulding') return [];
  const under = (isCurtain(t.kind) ? -98 : -46) * size;
  // Svislá kóta stojí vedle čela kaslíku, ne v něm.
  const x = Math.min(130 - side, -w - 18 * size);
  return [
    { a: [x, 0], b: [x, dz], text: mm(dz) },
    { a: [-w, under], b: [0, under], text: mm(w) },
  ];
}

export const sectionDims = (t: CeilingEdgeType, v: View) => (v.wall ? wallDims(t, v) : betweenDims(t, v));

/** Kótovací čára s šikmými značkami; `size` = výška písma v mm řezu. */
export function DimLine({ d, size }: { d: SectionDim; size: number }) {
  const [ax, ay] = [d.a[0], -d.a[1]];
  const [bx, by] = [d.b[0], -d.b[1]];
  const upright = Math.abs(ax - bx) < 0.5;
  const k = size * 0.35;
  const tick = (x: number, y: number) => `M${x - k} ${y + k}L${x + k} ${y - k}`;
  const x = upright ? ax - size * 0.4 : (ax + bx) / 2 + (d.shift ?? 0);
  const y = upright ? (ay + by) / 2 : ay - size * 0.35;
  return (
    <>
      <path class="k-c" d={`M${ax} ${ay}L${bx} ${by}${tick(ax, ay)}${tick(bx, by)}`} />
      <text
        class="k-t"
        x={x}
        y={y}
        text-anchor="middle"
        font-size={size}
        transform={upright ? `rotate(-90 ${x} ${y})` : undefined}
      >
        {d.text}
      </text>
    </>
  );
}
