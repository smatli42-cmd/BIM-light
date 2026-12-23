// Nové zarovnání osy trámu se stejnou polohou tělesa: osa se posune o rozdíl středu průřezu. Používá ruční
// změna zarovnání i přepočet umístění (osa podle zdi, krokví nebo sloupku platí pro výchozí zarovnání).
import type { Model } from '../model/types.ts';
import { beamFrame, beamSection } from './geometry.ts';
import type { Beam, BeamHAlign, BeamVAlign } from './types.ts';
import { add3, mul3 } from './vec3.ts';

const hOff = (v: BeamVAlign, h: number) => (v === 'top' ? -h / 2 : v === 'bottom' ? h / 2 : 0);
const lOff = (a: BeamHAlign, w: number) => (a === 'left' ? -w / 2 : a === 'right' ? w / 2 : 0);

export function realign(m: Model, b: Beam, vAlign: BeamVAlign, hAlign: BeamHAlign): Beam {
  if (b.vAlign === vAlign && b.hAlign === hAlign) return b;
  const { width, height } = beamSection(m, b);
  const f = beamFrame(b.start, b.end, b.rotation);
  const d = add3(
    mul3(f.up, hOff(b.vAlign, height) - hOff(vAlign, height)),
    mul3(f.left, lOff(b.hAlign, width) - lOff(hAlign, width)),
  );
  const r = (v: number) => Math.round(v * 10) / 10;
  const move = (p: Beam['start']) => ({ x: r(p.x + d.x), y: r(p.y + d.y), z: r(p.z + d.z) });
  return { ...b, vAlign, hAlign, start: move(b.start), end: move(b.end) };
}
